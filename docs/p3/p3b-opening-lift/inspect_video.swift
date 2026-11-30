import Foundation
import AVFoundation
import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let asset = AVURLAsset(url: folder.appendingPathComponent("p3b-mechanism-trial.mp4"))
let duration = CMTimeGetSeconds(asset.duration)
let track = asset.tracks(withMediaType: .video).first!
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter = .zero
let framesFolder = folder.appendingPathComponent("video-frames", isDirectory: true)
try FileManager.default.createDirectory(at: framesFolder, withIntermediateDirectories: true)
var frames: [[String: Any]] = []
for (index, second) in [0.5, 1.5, 2.4, 3.3, 4.8, 6.5, 8.6, 9.2].enumerated() {
    let image = try generator.copyCGImage(at: CMTime(seconds: second, preferredTimescale: 600), actualTime: nil)
    let bitmap = NSBitmapImageRep(cgImage: image)
    let data = bitmap.representation(using: .png, properties: [:])!
    let name = String(format: "frame-%02d.png", index)
    try data.write(to: framesFolder.appendingPathComponent(name))
    frames.append(["file": "video-frames/" + name, "seconds": second,
                   "width": image.width, "height": image.height])
}
let report: [String: Any] = ["duration_seconds": duration,
                           "nominal_fps": track.nominalFrameRate,
                           "width": track.naturalSize.width,
                           "height": track.naturalSize.height,
                           "frames": frames]
let data = try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys])
try data.write(to: folder.appendingPathComponent("video-verification.json"))
print(String(data: data, encoding: .utf8)!)
