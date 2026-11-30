import Foundation
import AVFoundation
import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let mode = CommandLine.arguments[2]
let asset = AVURLAsset(url: folder.appendingPathComponent("p3b-" + mode + ".mp4"))
let duration = CMTimeGetSeconds(asset.duration)
let track = asset.tracks(withMediaType: .video).first!
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter = .zero
let framesFolder = folder.appendingPathComponent("video-frames-" + mode, isDirectory: true)
try FileManager.default.createDirectory(at: framesFolder, withIntermediateDirectories: true)
var frames: [[String: Any]] = []
let times = mode == "cinch" ? [0.25, 0.75, 1.25, 1.75, 2.25] : [0.5, 1.5, 2.4, 4.0, 6.4, 7.8, 8.5, 10.5, 11.1]
for (index, second) in times.enumerated() {
    let image = try generator.copyCGImage(at: CMTime(seconds: second, preferredTimescale: 600), actualTime: nil)
    let bitmap = NSBitmapImageRep(cgImage: image)
    let data = bitmap.representation(using: .png, properties: [:])!
    let name = String(format: "frame-%02d.png", index)
    try data.write(to: framesFolder.appendingPathComponent(name))
    frames.append(["file": "video-frames-" + mode + "/" + name, "seconds": second,
                   "width": image.width, "height": image.height])
}
let report: [String: Any] = ["duration_seconds": duration,
                           "nominal_fps": track.nominalFrameRate,
                           "width": track.naturalSize.width,
                           "height": track.naturalSize.height,
                           "frames": frames]
let data = try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys])
try data.write(to: folder.appendingPathComponent("video-" + mode + ".json"))
print(String(data: data, encoding: .utf8)!)
