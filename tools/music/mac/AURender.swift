// billionSUNS – AURender: spielt MIDI-Spuren mit einem Audio-Unit-Instrument (z. B. BBC Symphony Orchestra Discover)
// offline ab und schreibt WAV-Dateien. Läuft auf dem Mac ohne Musikprogramm.
//
//   aurender list                                   – installierte Instrument-Plugins
//   aurender probe  <plugin>                        – Parameter, Presets und Zustandsschlüssel des Plugins
//   aurender ui     <plugin> <zustand.plist> …      – Plugin-Fenster öffnen; Instrument wählen, Fenster schließen →
//                                                     Zustand wird gespeichert (nacheinander für jede Datei)
//   aurender render <plugin> <zustand.plist> <spur.mid> <aus.wav> [--wait s] [--tail s] [--set adresse=wert …]
//   aurender mix    <wav-ordner> <aus.m4a>          – Spuren mit festen Pegeln zu einer AAC-Datei mischen
//   aurender batch  <plugin> <zustände/> <midi/> <aus/> [--wait s] [--tail s]
//                                                   – jede Spur <name>.mid mit <zustände>/<instrument>.plist
//                                                     (Instrument = Spurname, z. B. vln1_l)
import AppKit
import AudioToolbox
import AVFoundation
import CoreAudioKit
import Foundation

let SR = 48000.0
setvbuf(stdout, nil, _IONBF, 0)

func die(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }

func spin(_ sec: Double) {
    let end = Date().addingTimeInterval(sec)
    while Date() < end { RunLoop.current.run(until: Date().addingTimeInterval(0.05)) }
}

func instruments() -> [AVAudioUnitComponent] {
    let d = AudioComponentDescription(componentType: kAudioUnitType_MusicDevice, componentSubType: 0,
                                      componentManufacturer: 0, componentFlags: 0, componentFlagsMask: 0)
    return AVAudioUnitComponentManager.shared().components(matching: d)
}

func find(_ name: String) -> AVAudioUnitComponent {
    let n = name.lowercased()
    let all = instruments()
    if let c = all.first(where: { $0.name.lowercased() == n }) { return c }
    if let c = all.first(where: { "\($0.manufacturerName) \($0.name)".lowercased().contains(n) }) { return c }
    die("Plugin nicht gefunden: \(name). Installiert: " + all.map { "\($0.manufacturerName) – \($0.name)" }.joined(separator: ", "))
}

func instantiate(_ c: AVAudioUnitComponent) -> AVAudioUnitMIDIInstrument {
    var unit: AVAudioUnit?
    var err: Error?
    AVAudioUnit.instantiate(with: c.audioComponentDescription, options: []) { u, e in unit = u; err = e }
    let t0 = Date()
    while unit == nil && err == nil && Date().timeIntervalSince(t0) < 60 { spin(0.05) }
    guard let u = unit as? AVAudioUnitMIDIInstrument else { die("Plugin lässt sich nicht laden: \(String(describing: err))") }
    return u
}

func loadState(_ path: String) -> [String: Any] {
    guard let d = FileManager.default.contents(atPath: path),
          let p = try? PropertyListSerialization.propertyList(from: d, options: [], format: nil) as? [String: Any]
    else { die("Zustand fehlt oder ist unlesbar: \(path)") }
    return p
}

func saveState(_ s: [String: Any]?, _ path: String) {
    guard let s = s else { die("Plugin liefert keinen Zustand") }
    do {
        let d = try PropertyListSerialization.data(fromPropertyList: s, format: .binary, options: 0)
        try d.write(to: URL(fileURLWithPath: path))
        print("gespeichert: \(path) (\(d.count) Bytes)")
    } catch { die("Speichern fehlgeschlagen: \(error)") }
}

// ---------------- MIDI lesen ----------------
struct Ev { var t: Double; var b: [UInt8] }

func loadMIDI(_ path: String) -> [Ev] {
    var seqO: MusicSequence?
    NewMusicSequence(&seqO)
    guard let seq = seqO else { die("MusicSequence") }
    let st = MusicSequenceFileLoad(seq, URL(fileURLWithPath: path) as CFURL, .midiType, MusicSequenceLoadFlags())
    if st != noErr { die("MIDI unlesbar (\(st)): \(path)") }
    var n: UInt32 = 0
    MusicSequenceGetTrackCount(seq, &n)
    var evs = [Ev]()
    for i in 0..<n {
        var trO: MusicTrack?
        MusicSequenceGetIndTrack(seq, i, &trO)
        guard let tr = trO else { continue }
        var itO: MusicEventIterator?
        NewMusicEventIterator(tr, &itO)
        guard let it = itO else { continue }
        var has: DarwinBoolean = false
        MusicEventIteratorHasCurrentEvent(it, &has)
        while has.boolValue {
            var ts: MusicTimeStamp = 0
            var type: MusicEventType = 0
            var data: UnsafeRawPointer?
            var size: UInt32 = 0
            MusicEventIteratorGetEventInfo(it, &ts, &type, &data, &size)
            var sec: Float64 = 0
            MusicSequenceGetSecondsForBeats(seq, ts, &sec)
            if let p = data {
                if type == kMusicEventType_MIDINoteMessage {
                    let m = p.assumingMemoryBound(to: MIDINoteMessage.self).pointee
                    var sec2: Float64 = 0
                    MusicSequenceGetSecondsForBeats(seq, ts + MusicTimeStamp(m.duration), &sec2)
                    evs.append(Ev(t: sec, b: [0x90 | (m.channel & 15), m.note, max(1, m.velocity)]))
                    evs.append(Ev(t: sec2, b: [0x80 | (m.channel & 15), m.note, 0]))
                } else if type == kMusicEventType_MIDIChannelMessage {
                    let m = p.assumingMemoryBound(to: MIDIChannelMessage.self).pointee
                    evs.append(Ev(t: sec, b: [m.status, m.data1, m.data2]))
                }
            }
            MusicEventIteratorNextEvent(it)
            MusicEventIteratorHasCurrentEvent(it, &has)
        }
        DisposeMusicEventIterator(it)
    }
    DisposeMusicSequence(seq)
    // gleiche Zeit: Controller zuerst, dann Note-aus, dann Note-an (Legato-Überlappung bleibt erhalten)
    func rank(_ e: Ev) -> Int { let s = e.b[0] & 0xF0; return s == 0xB0 ? 0 : (s == 0x80 ? 1 : 2) }
    return evs.sorted { $0.t != $1.t ? $0.t < $1.t : rank($0) < rank($1) }
}

// ---------------- Offline rendern ----------------
func render(_ comp: AVAudioUnitComponent, state: String, midi: String, out: String, wait: Double, tail: Double) {
    let evs = loadMIDI(midi)
    if evs.isEmpty { print("leer: \(midi)"); return }
    let unit = instantiate(comp)
    let engine = AVAudioEngine()
    let fmt = AVAudioFormat(standardFormatWithSampleRate: SR, channels: 2)!
    let block: AVAudioFrameCount = 256
    do { try engine.enableManualRenderingMode(.offline, format: fmt, maximumFrameCount: block) } catch { die("Offline-Modus: \(error)") }
    engine.attach(unit)
    engine.connect(unit, to: engine.mainMixerNode, format: fmt)
    engine.mainMixerNode.outputVolume = 1.0
    unit.auAudioUnit.fullState = loadState(state)
    for (addr, val) in SETS {
        if let p = unit.auAudioUnit.parameterTree?.parameter(withAddress: addr) { p.value = val }
    }
    do { try engine.start() } catch { die("Engine: \(error)") }
    // Proben laden lassen (das Plugin lädt im Hintergrund)
    spin(wait)
    let buf = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: block)!
    let settings: [String: Any] = [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: SR, AVNumberOfChannelsKey: 2,
                                   AVLinearPCMBitDepthKey: 32, AVLinearPCMIsFloatKey: true, AVLinearPCMIsNonInterleaved: false]
    let file: AVAudioFile
    do { file = try AVAudioFile(forWriting: URL(fileURLWithPath: out), settings: settings, commonFormat: .pcmFormatFloat32, interleaved: false) }
    catch { die("WAV: \(error)") }
    let sched = unit.auAudioUnit.scheduleMIDIEventBlock
    // Vorlauf: ein paar Blöcke Stille, damit das Plugin bereit ist
    for _ in 0..<Int(0.5 * SR / Double(block)) { _ = try? engine.renderOffline(block, to: buf) }
    let total = Int64((evs.last!.t + tail) * SR)
    var pos: Int64 = 0
    var ei = 0
    var peak: Float = 0
    var retries = 0
    while pos < total {
        let n = AVAudioFrameCount(min(Int64(block), total - pos))
        let end = pos + Int64(n)
        while ei < evs.count && Int64(evs[ei].t * SR) < end {
            let off = max(0, Int64(evs[ei].t * SR) - pos)
            var b = evs[ei].b
            if let s = sched {
                s(AUEventSampleTimeImmediate + AUEventSampleTime(off), 0, b.count, &b)
            } else {
                unit.sendMIDIEvent(b[0], data1: b[1], data2: b[2])
            }
            ei += 1
        }
        do {
            let st = try engine.renderOffline(n, to: buf)
            switch st {
            case .success:
                try file.write(from: buf)
                pos += Int64(buf.frameLength)
                if let ch = buf.floatChannelData {
                    for c in 0..<Int(buf.format.channelCount) {
                        for i in 0..<Int(buf.frameLength) { peak = max(peak, abs(ch[c][i])) }
                    }
                }
                retries = 0
            case .insufficientDataFromInputNode, .cannotDoInCurrentContext:
                retries += 1
                if retries > 2000 { die("Plugin liefert keine Daten") }
                usleep(1000)
            case .error:
                die("Renderfehler bei \(pos)")
            @unknown default:
                die("unbekannter Status")
            }
        } catch { die("Render: \(error)") }
    }
    engine.stop()
    print(String(format: "%@: %.1f s, Spitze %.1f dBFS", (out as NSString).lastPathComponent, Double(total) / SR, 20 * log10(Double(max(peak, 1e-9)))))
}

// ---------------- Fenster zum Auswählen ----------------
final class Closer: NSObject, NSWindowDelegate {
    var closed = false
    func windowWillClose(_ notification: Notification) { closed = true }
}

func pluginView(_ unit: AVAudioUnit) -> NSView? {
    var vc: NSViewController?
    var done = false
    unit.auAudioUnit.requestViewController { v in vc = v; done = true }
    let t0 = Date()
    while !done && Date().timeIntervalSince(t0) < 10 { spin(0.05) }
    if let v = vc { return v.view }
    // AUv2-Cocoa-Ansicht
    let au = unit.audioUnit
    var size: UInt32 = 0
    var w: DarwinBoolean = false
    guard AudioUnitGetPropertyInfo(au, kAudioUnitProperty_CocoaUI, kAudioUnitScope_Global, 0, &size, &w) == noErr, size > 0 else { return nil }
    let p = UnsafeMutableRawPointer.allocate(byteCount: Int(size), alignment: 16)
    defer { p.deallocate() }
    guard AudioUnitGetProperty(au, kAudioUnitProperty_CocoaUI, kAudioUnitScope_Global, 0, p, &size) == noErr else { return nil }
    let info = p.assumingMemoryBound(to: AudioUnitCocoaViewInfo.self).pointee
    let url = info.mCocoaAUViewBundleLocation.takeUnretainedValue() as URL
    let cls = info.mCocoaAUViewClass.takeUnretainedValue() as String
    guard let bundle = Bundle(url: url), let c = bundle.classNamed(cls) as? NSObject.Type else { return nil }
    let f = c.init()
    let sel = NSSelectorFromString("uiViewForAudioUnit:withSize:")
    guard f.responds(to: sel), let imp = f.method(for: sel) else { return nil }
    typealias Fn = @convention(c) (AnyObject, Selector, AudioUnit, NSSize) -> Unmanaged<NSView>?
    let fn = unsafeBitCast(imp, to: Fn.self)
    return fn(f, sel, au, NSSize(width: 900, height: 600))?.takeUnretainedValue()
}

func ui(_ comp: AVAudioUnitComponent, _ files: [String]) {
    let app = NSApplication.shared
    app.setActivationPolicy(.regular)
    app.finishLaunching()
    for path in files {
        let unit = instantiate(comp)
        if FileManager.default.fileExists(atPath: path) { unit.auAudioUnit.fullState = loadState(path) }
        guard let view = pluginView(unit) else { die("Plugin hat keine Oberfläche") }
        let name = ((path as NSString).lastPathComponent as NSString).deletingPathExtension
        let win = NSWindow(contentRect: NSRect(origin: .zero, size: view.frame.size == .zero ? NSSize(width: 900, height: 600) : view.frame.size),
                           styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
        win.title = "billionSUNS – \(name): Instrument wählen, dann Fenster schließen"
        win.contentView = view
        win.isReleasedWhenClosed = false
        let closer = Closer()
        win.delegate = closer
        win.center()
        win.makeKeyAndOrderFront(nil)
        app.activate(ignoringOtherApps: true)
        print("Fenster offen: \(name)")
        while !closer.closed {
            if let e = app.nextEvent(matching: .any, until: Date().addingTimeInterval(0.05), inMode: .default, dequeue: true) { app.sendEvent(e) }
        }
        saveState(unit.auAudioUnit.fullState, path)
    }
}

// Ein Fenster bleibt offen; steht in <ordner>/.speichern ein Name, wird der aktuelle Zustand als <name>.plist gesichert.
func waehl(_ comp: AVAudioUnitComponent, _ dir: String, _ start: String?) {
    let app = NSApplication.shared
    app.setActivationPolicy(.regular)
    app.finishLaunching()
    let unit = instantiate(comp)
    if let s = start { unit.auAudioUnit.fullState = loadState(s) }
    guard let view = pluginView(unit) else { die("Plugin hat keine Oberfläche") }
    let win = NSWindow(contentRect: NSRect(origin: .zero, size: view.frame.size == .zero ? NSSize(width: 900, height: 600) : view.frame.size),
                       styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
    win.title = "billionSUNS – Klänge wählen"
    win.contentView = view
    win.isReleasedWhenClosed = false
    let closer = Closer()
    win.delegate = closer
    win.center()
    win.makeKeyAndOrderFront(nil)
    app.activate(ignoringOtherApps: true)
    let flag = (dir as NSString).appendingPathComponent(".speichern")
    // Jeder neu gewählte Klang wird von selbst gesichert (<Familie>_<Name>.plist), sobald er 1 s unverändert ist.
    func klang(_ st: [String: Any]?) -> String? {
        guard let d = st?["jucePluginState"] as? Data, let t = String(data: d.dropFirst(8).prefix(400), encoding: .utf8) else { return nil }
        func attr(_ k: String) -> String? {
            guard let a = t.range(of: " \(k)=\""), let b = t[a.upperBound...].firstIndex(of: "\"") else { return nil }
            return String(t[a.upperBound..<b])
        }
        guard let f = attr("family"), let n = attr("name") else { return nil }
        return "\(f)_\(n)".replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: " ", with: "_")
    }
    var letzter = "", seit = Date(), gesichert = Set<String>(), naechste = Date()
    while !closer.closed {
        if let e = app.nextEvent(matching: .any, until: Date().addingTimeInterval(0.05), inMode: .default, dequeue: true) { app.sendEvent(e) }
        if Date() > naechste {
            naechste = Date().addingTimeInterval(0.4)
            let st = unit.auAudioUnit.fullState
            if let n = klang(st) {
                if n != letzter { letzter = n; seit = Date() }
                else if Date().timeIntervalSince(seit) > 1, !gesichert.contains(n) {
                    gesichert.insert(n)
                    saveState(st, (dir as NSString).appendingPathComponent(n + ".plist"))
                }
            }
        }
        if let n = try? String(contentsOfFile: flag, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines), !n.isEmpty {
            try? FileManager.default.removeItem(atPath: flag)
            saveState(unit.auAudioUnit.fullState, (dir as NSString).appendingPathComponent(n + ".plist"))
        }
    }
}

func probe(_ comp: AVAudioUnitComponent) {
    let unit = instantiate(comp)
    let au = unit.auAudioUnit
    print("Plugin: \(comp.manufacturerName) – \(comp.name) \(comp.versionString)")
    print("Presets: " + (au.factoryPresets ?? []).map { "\($0.number):\($0.name)" }.joined(separator: ", "))
    for p in au.parameterTree?.allParameters ?? [] {
        print(String(format: "  Parameter %@ (%llu) %.2f…%.2f = %.2f", p.displayName, p.address, p.minValue, p.maxValue, p.value))
    }
    if let s = au.fullState {
        for (k, v) in s.sorted(by: { $0.key < $1.key }) {
            if let d = v as? Data { print("  Zustand \(k): Daten \(d.count) Bytes") } else { print("  Zustand \(k): \(v)") }
        }
    }
}

// ---------------- Orchester zusammenmischen (für die Übergabe) ----------------
// Pegel je Spur in dB, wie in produce.py (GAIN). Ergebnis: AAC-Datei, Spitze bei −1 dBFS.
let GAIN: [String: Float] = ["vln1_l": 0, "vln2_l": -1, "vla_l": -1, "vc_l": 0, "cb_l": -1, "vc_s": -3, "cb_s": -4,
                             "vln2_s": -5, "fl_l": -3, "ob_l": -4, "cl_l": -3, "bsn_l": -5, "hn_l": -4, "tbn_l": -6,
                             "tpt_l": -8, "tba_l": -7, "harp": -4, "timp": -5,
                             "pad": 0, "bass": 0, "arp": -6, "chm": -3, "cha": -2, "eps": -4]

func mixdown(_ dir: String, _ out: String, only: Set<String>? = nil, skip: Set<String> = []) {
    let fm = FileManager.default
    let wavs = ((try? fm.contentsOfDirectory(atPath: dir)) ?? []).filter { $0.hasSuffix(".wav") }.sorted().filter {
        let n = ($0 as NSString).deletingPathExtension
        return (only == nil || only!.contains(n)) && !skip.contains(n)
    }
    var L = [Float](), R = [Float]()
    for w in wavs {
        let name = (w as NSString).deletingPathExtension
        guard let f = try? AVAudioFile(forReading: URL(fileURLWithPath: (dir as NSString).appendingPathComponent(w))) else { continue }
        let n = Int(f.length)
        guard let b = AVAudioPCMBuffer(pcmFormat: f.processingFormat, frameCapacity: AVAudioFrameCount(n)) else { continue }
        do { try f.read(into: b) } catch { print("unlesbar: \(w)"); continue }
        if L.count < n { L += [Float](repeating: 0, count: n - L.count); R += [Float](repeating: 0, count: n - R.count) }
        let g = powf(10, (GAIN[name] ?? -4) / 20)
        let ch = b.floatChannelData!
        let c1 = b.format.channelCount > 1 ? 1 : 0
        for i in 0..<Int(b.frameLength) { L[i] += ch[0][i] * g; R[i] += ch[c1][i] * g }
        print("  + \(name)")
    }
    if L.isEmpty { die("keine Spuren in \(dir)") }
    var peak: Float = 1e-9
    for i in 0..<L.count { peak = max(peak, abs(L[i]), abs(R[i])) }
    let k = 0.89 / peak
    let fmt = AVAudioFormat(standardFormatWithSampleRate: SR, channels: 2)!
    let settings: [String: Any] = [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: SR, AVNumberOfChannelsKey: 2,
                                   AVEncoderBitRateKey: 320000]
    let file: AVAudioFile
    do { file = try AVAudioFile(forWriting: URL(fileURLWithPath: out), settings: settings, commonFormat: .pcmFormatFloat32, interleaved: false) }
    catch { die("AAC: \(error)") }
    let block = 48000
    var pos = 0
    let buf = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: AVAudioFrameCount(block))!
    while pos < L.count {
        let n = min(block, L.count - pos)
        let ch = buf.floatChannelData!
        for i in 0..<n { ch[0][i] = L[pos + i] * k; ch[1][i] = R[pos + i] * k }
        buf.frameLength = AVAudioFrameCount(n)
        do { try file.write(from: buf) } catch { die("Schreiben: \(error)") }
        pos += n
    }
    print(String(format: "%@: %.1f s, Ausgleich %+.1f dB", (out as NSString).lastPathComponent, Double(L.count) / SR, 20 * log10(Double(k))))
}

// ---------------- Kommandozeile ----------------
var args = Array(CommandLine.arguments.dropFirst())
func opt(_ name: String, _ def: Double) -> Double {
    if let i = args.firstIndex(of: name), i + 1 < args.count, let v = Double(args[i + 1]) { args.removeSubrange(i...i + 1); return v }
    return def
}
var SETS = [(AUParameterAddress, AUValue)]()
while let i = args.firstIndex(of: "--set"), i + 1 < args.count {
    let kv = args[i + 1].split(separator: "=")
    if kv.count == 2, let a = UInt64(kv[0]), let v = Float(kv[1]) { SETS.append((a, v)) }
    args.removeSubrange(i...i + 1)
}
let wait = opt("--wait", 20)
let tail = opt("--tail", 8)
guard let cmd = args.first else { die("aurender list | probe | ui | render | batch") }
switch cmd {
case "list":
    for c in instruments() { print("\(c.manufacturerName) – \(c.name) (\(c.typeName), \(c.versionString))") }
case "probe" where args.count >= 2:
    probe(find(args[1]))
case "ui" where args.count >= 3:
    ui(find(args[1]), Array(args[2...]))
case "waehl" where args.count >= 3:
    waehl(find(args[1]), args[2], args.count > 3 ? args[3] : nil)
case "render" where args.count >= 5:
    render(find(args[1]), state: args[2], midi: args[3], out: args[4], wait: wait, tail: tail)
case "mix" where args.count >= 3:
    // aurender mix <ordner> <aus.m4a> [nur a,b,c] | [ohne a,b,c]
    var only: Set<String>? = nil
    var skip = Set<String>()
    if args.count >= 5 && args[3] == "nur" { only = Set(args[4].split(separator: ",").map(String.init)) }
    if args.count >= 5 && args[3] == "ohne" { skip = Set(args[4].split(separator: ",").map(String.init)) }
    mixdown(args[1], args[2], only: only, skip: skip)
case "batch" where args.count >= 5:
    let comp = find(args[1])
    let fm = FileManager.default
    let mids = ((try? fm.contentsOfDirectory(atPath: args[3])) ?? []).filter { $0.hasSuffix(".mid") }.sorted()
    try? fm.createDirectory(atPath: args[4], withIntermediateDirectories: true)
    for m in mids {
        let name = (m as NSString).deletingPathExtension
        let state = (args[2] as NSString).appendingPathComponent(name + ".plist")
        if !fm.fileExists(atPath: state) { print("übersprungen (kein Zustand): \(name)"); continue }
        render(comp, state: state, midi: (args[3] as NSString).appendingPathComponent(m),
               out: (args[4] as NSString).appendingPathComponent(name + ".wav"), wait: wait, tail: tail)
    }
default:
    die("unbekannter Befehl")
}
