import Foundation
import AVFoundation
import AppKit

let input = URL(fileURLWithPath: CommandLine.arguments[1])
let output = URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
let asset = AVURLAsset(url: input)
let duration = CMTimeGetSeconds(asset.duration)
let track = asset.tracks(withMediaType: .video).first!
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter = .zero
var frames: [[String: Any]] = []
for i in 0..<16 {
    let second = min(duration - 0.1, 0.2 + duration * Double(i) / 16.0)
    var actual = CMTime.zero
    let image = try generator.copyCGImage(at: CMTime(seconds: second, preferredTimescale: 600), actualTime: &actual)
    let data = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])!
    let name = String(format: "frame-%02d.png", i)
    try data.write(to: output.appendingPathComponent(name))
    frames.append(["file": name, "requested_seconds": second,
                   "actual_seconds": CMTimeGetSeconds(actual), "width": image.width, "height": image.height])
}
let report: [String: Any] = ["source": input.lastPathComponent, "duration_seconds": duration,
                           "fps": track.nominalFrameRate, "frames": frames]
let data = try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys])
try data.write(to: output.appendingPathComponent("frames.json"))
print(String(data: data, encoding: .utf8)!)
