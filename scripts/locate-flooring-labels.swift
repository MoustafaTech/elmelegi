import Foundation
import Vision
for path in CommandLine.arguments.dropFirst() {
 let r=VNRecognizeTextRequest();r.recognitionLevel = .accurate;r.recognitionLanguages=["en-US"];r.usesLanguageCorrection=false
 try VNImageRequestHandler(url:URL(fileURLWithPath:path)).perform([r])
 for o in r.results ?? [] {if let s=o.topCandidates(1).first?.string, s.range(of:"^[0-9]{5}$",options:.regularExpression) != nil {print("\(URL(fileURLWithPath:path).lastPathComponent) \(s) \(1-o.boundingBox.maxY)")}}
}
