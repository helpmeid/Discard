import SwiftUI
import ScreenCaptureKit
import WebRTC
import CoreMedia
import CoreVideo
import Foundation

@main struct DiscardMirrorApp: App {
    var body: some Scene { WindowGroup { MirrorView() } }
}

struct MirrorView: View {
    @StateObject private var engine = MirrorEngine()
    @State private var code = ""
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Image(systemName: "iphone.and.arrow.forward").font(.system(size: 54)).foregroundStyle(.blue)
                    Text("Mirror your iPhone").font(.largeTitle.bold())
                    Text("Open Games → Phone Mirroring → Watch on Chromebook in Discard. Enter its room code below.").foregroundStyle(.secondary)
                    TextField("ABCDE", text: $code).textInputAutocapitalization(.characters)
                        .autocorrectionDisabled().font(.system(.title, design: .monospaced))
                        .padding().background(.thinMaterial, in: RoundedRectangle(cornerRadius: 12))
                        .disabled(engine.active)
                    Button("Pair with Chromebook") { engine.connect(code: code) }
                        .buttonStyle(.borderedProminent).disabled(engine.active || code.trimmingCharacters(in: .whitespacesAndNewlines).count != 5)
                    if !engine.pin.isEmpty {
                        Text("Compare this PIN on your Chromebook:").foregroundStyle(.secondary)
                        Text(engine.pin).font(.system(size: 36, weight: .bold, design: .monospaced))
                    }
                    Text(engine.status).accessibilityLabel("Connection status: \(engine.status)")
                    Button("Start full-screen sharing") { engine.presentPicker() }
                        .buttonStyle(.borderedProminent).disabled(!engine.ready || engine.capturing)
                    Button("Stop sharing and disconnect", role: .destructive) { engine.stop("Disconnected.") }
                        .buttonStyle(.bordered).disabled(!engine.active)
                    Text("Video only in this experimental version. Choose the entire display in Apple's picker. Your Chromebook must approve the PIN first. No screen recording is saved. Stop before opening private information.").font(.footnote).foregroundStyle(.secondary)
                }.padding(24)
            }.navigationTitle("Discard Mirror").navigationBarTitleDisplayMode(.inline)
        }.preferredColorScheme(.dark)
    }
}

final class MirrorEngine: NSObject, ObservableObject, SCContentSharingPickerObserver, SCStreamOutput, SCStreamDelegate, RTCPeerConnectionDelegate {
    @Published private(set) var status = "Ready to pair."
    @Published private(set) var pin = ""
    @Published private(set) var active = false
    @Published private(set) var ready = false
    @Published private(set) var capturing = false
    private let factory = RTCPeerConnectionFactory(encoderFactory: RTCDefaultVideoEncoderFactory(), decoderFactory: RTCDefaultVideoDecoderFactory())
    private var connection: RTCPeerConnection?
    private var source: RTCVideoSource?
    private var capturer: RTCVideoCapturer?
    private var stream: SCStream?
    private var socket: URLSessionWebSocketTask?
    private var heartbeat: Timer?
    private var timeout: Timer?
    private var destination = "", connectionID = ""
    private var offered = false, answered = false
    private var remoteCandidates: [RTCIceCandidate] = []
    private var generation = UUID()
    private let picker = SCContentSharingPicker.shared

    func connect(code: String) {
        let clean = code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        guard clean.range(of: "^[A-Z]{5}$", options: .regularExpression) != nil else { status = "Enter five letters."; return }
        stop("")
        active = true
        pin = String(format: "%06d", Int.random(in: 0...999999))
        destination = "discard-mirror-v1-" + clean
        connectionID = "mc_" + UUID().uuidString.lowercased()
        let id = "discard-ios-" + UUID().uuidString.lowercased()
        let token = UUID().uuidString.lowercased()
        let url = URL(string: "wss://0.peerjs.com:443/peerjs?key=peerjs&id=\(id)&token=\(token)&version=1.5.4")!
        let ws = URLSession.shared.webSocketTask(with: url)
        socket = ws
        ws.resume()
        let attempt = generation
        receive(ws, attempt)
        heartbeat = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in self?.send(["type":"HEARTBEAT"]) }
        timeout = Timer.scheduledTimer(withTimeInterval: 60, repeats: false) { [weak self] _ in self?.stop("Pairing timed out. Try again.") }
        status = "Connecting to the Chromebook…"
    }
    private func receive(_ ws: URLSessionWebSocketTask, _ attempt: UUID) {
        ws.receive { [weak self] result in
            DispatchQueue.main.async {
                guard let self, self.generation == attempt, self.socket === ws else { return }
                switch result {
                case .failure: self.stop("Signaling connection lost. Pair again.")
                case .success(let message):
                    let data: Data?
                    switch message { case .string(let s): data = s.data(using: .utf8); case .data(let d): data = d; @unknown default: data = nil }
                    if let data, let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] { self.handle(obj) }
                    if self.socket === ws { self.receive(ws, attempt) }
                }
            }
        }
    }
    private func send(_ object: [String: Any]) {
        guard let ws = socket, let data = try? JSONSerialization.data(withJSONObject: object), let string = String(data: data, encoding: .utf8) else { return }
        ws.send(.string(string)) { [weak self] error in
            if error != nil { DispatchQueue.main.async { if self?.socket === ws { self?.stop("Signaling failed. Pair again.") } } }
        }
    }
    private func handle(_ obj: [String: Any]) {
        let type = obj["type"] as? String ?? ""
        if type == "OPEN" { setupPeer(); return }
        if ["ERROR","ID-TAKEN","INVALID-KEY"].contains(type) { stop("Pairing service unavailable."); return }
        guard obj["src"] as? String == destination else { return }
        if ["LEAVE","EXPIRE"].contains(type) { stop("Chromebook disconnected or room expired."); return }
        guard let payload = obj["payload"] as? [String: Any], payload["connectionId"] as? String == connectionID else { return }
        if type == "ANSWER", !answered, let sdp = payload["sdp"] as? [String: Any], let text = sdp["sdp"] as? String, let pc = connection {
            pc.setRemoteDescription(RTCSessionDescription(type: .answer, sdp: text)) { [weak self] err in
                DispatchQueue.main.async {
                    guard let self, self.connection === pc else { return }
                    if let err { self.stop(err.localizedDescription); return }
                    self.answered = true
                    for candidate in self.remoteCandidates { pc.add(candidate, completionHandler: { _ in }) }
                    self.remoteCandidates.removeAll()
                    self.status = "Approved. Start full-screen sharing."
                    self.ready = true
                    self.timeout?.invalidate()
                }
            }
        } else if type == "CANDIDATE", let item = payload["candidate"] as? [String: Any], let candidate = item["candidate"] as? String, let line = item["sdpMLineIndex"] as? Int32 {
            let ice = RTCIceCandidate(sdp: candidate, sdpMLineIndex: line, sdpMid: item["sdpMid"] as? String)
            if answered { connection?.add(ice, completionHandler: { _ in }) } else { remoteCandidates.append(ice) }
        }
    }
    private func setupPeer() {
        guard connection == nil else { return }
        let config = RTCConfiguration()
        config.sdpSemantics = .unifiedPlan
        config.iceServers = [
            RTCIceServer(urlStrings: ["stun:stun.l.google.com:19302","stun:stun1.l.google.com:19302"]),
            RTCIceServer(urlStrings: ["turn:openrelay.metered.ca:80","turn:openrelay.metered.ca:443","turns:openrelay.metered.ca:443?transport=tcp"], username: "openrelayproject", credential: "openrelayproject")
        ]
        let constraints = RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil)
        guard let pc = factory.peerConnection(with: config, constraints: constraints, delegate: self) else { stop("WebRTC unavailable."); return }
        connection = pc
        let video = factory.videoSource()
        source = video
        capturer = RTCVideoCapturer(delegate: video)
        let track = factory.videoTrack(with: video, trackId: "discard-screen")
        let transceiver = RTCRtpTransceiverInit()
        transceiver.direction = .sendOnly
        transceiver.streamIds = ["discard-mirror"]
        _ = pc.addTransceiver(with: track, init: transceiver)
        pc.offer(for: constraints) { [weak self] description, error in
            DispatchQueue.main.async {
                guard let self, self.connection === pc else { return }
                guard let description, error == nil else { self.stop("Unable to create video offer."); return }
                pc.setLocalDescription(description) { err in
                    DispatchQueue.main.async {
                        guard self.connection === pc else { return }
                        if let err { self.stop(err.localizedDescription); return }
                        self.sendOfferIfGathered(pc)
                    }
                }
            }
        }
    }
    private func sendOfferIfGathered(_ pc: RTCPeerConnection) {
        guard connection === pc, !offered, pc.iceGatheringState == .complete, let desc = pc.localDescription else { return }
        offered = true
        send(["type":"OFFER","dst":destination,"payload":["type":"media","connectionId":connectionID,"sdp":["type":"offer","sdp":desc.sdp],"metadata":["kind":"discard-native-v1","pin":pin],"browser":"Native"]])
        status = "Compare the PIN and approve on your Chromebook."
    }
    func presentPicker() {
        guard ready, active, !capturing else { return }
        var configuration = SCContentSharingPickerConfiguration()
        configuration.showsMicrophoneControl = false
        picker.defaultConfiguration = configuration
        picker.remove(self)
        picker.add(self)
        picker.isActive = true
        picker.present()
    }
    func contentSharingPicker(_ picker: SCContentSharingPicker, didUpdateWith filter: SCContentFilter, for stream: SCStream?) {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.ready, !self.capturing else { return }
            let attempt = self.generation
            self.capturing = true
            let config = SCStreamConfiguration()
            config.minimumFrameInterval = CMTime(value: 1, timescale: 30)
            config.pixelFormat = kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
            config.capturesAudio = false
            let capture = SCStream(filter: filter, configuration: config, delegate: self)
            self.stream = capture
            Task { @MainActor in
                do {
                    try capture.addStreamOutput(self, type: .screen, sampleHandlerQueue: .main)
                    try await capture.startCapture()
                    if self.generation != attempt { try? await capture.stopCapture(); return }
                    self.status = "Sharing. You can now switch apps."
                } catch { if self.generation == attempt { self.stop("Capture failed: " + error.localizedDescription) } }
            }
        }
    }
    func contentSharingPicker(_ picker: SCContentSharingPicker, didCancelFor stream: SCStream?) { DispatchQueue.main.async { self.status = "Selection cancelled. Tap Start to try again." } }
    func contentSharingPickerStartDidFailWithError(_ error: Error) { DispatchQueue.main.async { self.status = "Picker failed: " + error.localizedDescription } }
    func stream(_ stream: SCStream, didStopWithError error: Error) { DispatchQueue.main.async { if self.stream === stream { self.stop("Screen sharing stopped: " + error.localizedDescription) } } }
    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, self.stream === stream, let pixel = CMSampleBufferGetImageBuffer(sampleBuffer), let source, let capturer else { return }
        let timestamp = CMSampleBufferGetPresentationTimeStamp(sampleBuffer).seconds
        guard timestamp.isFinite else { return }
        let width = CVPixelBufferGetWidth(pixel), height = CVPixelBufferGetHeight(pixel)
        let scale = min(1.0, 1280.0 / Double(max(width, height)))
        source.adaptOutputFormat(toWidth: Int32(max(2, Int(Double(width)*scale)/2*2)), height: Int32(max(2, Int(Double(height)*scale)/2*2)), fps: 30)
        source.capturer(capturer, didCapture: RTCVideoFrame(buffer: RTCCVPixelBuffer(pixelBuffer: pixel), rotation: ._0, timeStampNs: Int64(timestamp * 1_000_000_000)))
    }
    func stop(_ message: String) {
        generation = UUID()
        heartbeat?.invalidate(); heartbeat = nil
        timeout?.invalidate(); timeout = nil
        picker.remove(self); picker.isActive = false
        let old = stream; stream = nil
        if let old { Task { try? await old.stopCapture() } }
        let pc = connection; connection = nil; pc?.close()
        let ws = socket; socket = nil; ws?.cancel(with: .normalClosure, reason: nil)
        source = nil; capturer = nil; offered = false; answered = false
        remoteCandidates.removeAll()
        active = false; ready = false; capturing = false; pin = ""; status = message
    }
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange stateChanged: RTCSignalingState) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didAdd stream: RTCMediaStream) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didRemove stream: RTCMediaStream) {}
    func peerConnectionShouldNegotiate(_ peerConnection: RTCPeerConnection) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceConnectionState) {
        DispatchQueue.main.async {
            guard self.connection === peerConnection else { return }
            if newState == .failed || newState == .closed { self.stop("Video connection ended. Pair again.") }
        }
    }
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceGatheringState) { DispatchQueue.main.async { self.sendOfferIfGathered(peerConnection) } }
    func peerConnection(_ peerConnection: RTCPeerConnection, didGenerate candidate: RTCIceCandidate) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didRemove candidates: [RTCIceCandidate]) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didOpen dataChannel: RTCDataChannel) {}
}
