import Foundation
import Vision
import AppKit
for path in CommandLine.arguments.dropFirst() {
 let url=URL(fileURLWithPath:path)
 let request=VNRecognizeTextRequest(); request.recognitionLevel = .accurate; request.recognitionLanguages=["en-US"];request.usesLanguageCorrection=false
 do {try VNImageRequestHandler(url:url).perform([request]);print("PAGE \(url.lastPathComponent)"); for o in request.results ?? [] {if let s=o.topCandidates(1).first {print(s.string)}}} catch { print(error) }
}
