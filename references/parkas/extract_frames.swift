import Foundation
import AVFoundation
import AppKit

let folder = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let asset = AVURLAsset(url: folder.appendingPathComponent("techdown-product-video.mp4"))
let duration = CMTimeGetSeconds(asset.duration)
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
print("duration_seconds=\(duration)")
for index in 0..<12 {
    let second = duration * (Double(index) + 0.5) / 12
    let image = try generator.copyCGImage(at: CMTime(seconds: second, preferredTimescale: 600), actualTime: nil)
    let bitmap = NSBitmapImageRep(cgImage: image)
    let data = bitmap.representation(using: .png, properties: [:])!
    try data.write(to: folder.appendingPathComponent(String(format: "frame-%02d.png", index)))
    print(String(format: "frame-%02d=%.3fs %dx%d", index, second, image.width, image.height))
}
