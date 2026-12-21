import Foundation
import Vision

for path in CommandLine.arguments.dropFirst() {
    do {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.recognitionLanguages = ["ko-KR", "en-US"]
        try VNImageRequestHandler(url: URL(fileURLWithPath: path)).perform([request])
        let words = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
        print("SIMULATOR_SCREEN_TEXT", (path as NSString).lastPathComponent,
              words.joined(separator: " | ").prefix(1000))
    } catch {
        print("Screenshot OCR unavailable:", error.localizedDescription)
    }
}
