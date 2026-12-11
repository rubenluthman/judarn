import SwiftUI
import Testing

@testable import Judarn

@Suite("Judarn tint on system controls") @MainActor
struct ControlTintTests {
    /// `.tint` is one value every system control under the call reads, so one probe filled with it shows
    /// what they get.
    private func tint(of view: some View) throws -> [UInt8] {
        let renderer = ImageRenderer(content: view.environment(\.colorScheme, .light))
        let image = try #require(renderer.cgImage)
        var pixel = [UInt8](repeating: 0, count: 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        try pixel.withUnsafeMutableBytes { buffer in
            let context = try #require(CGContext(
                data: buffer.baseAddress, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: space,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(image, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        }
        return pixel
    }

    private var probe: some View {
        Rectangle().fill(.tint).frame(width: 8, height: 8)
    }

    @Test("judarnAccent tints the system's controls with the accent")
    func accentTints() throws {
        let red = Color(.sRGB, red: 1, green: 0, blue: 0)
        #expect(try tint(of: probe.judarnAccent(red)) == [255, 0, 0, 255])
    }

    @Test("Without judarnAccent the system keeps its own color, not the ink default")
    func systemColorStays() throws {
        let pixel = try tint(of: probe)
        let ink = try tint(of: JudarnColors.ink100.frame(width: 8, height: 8))
        #expect(pixel != ink)
    }
}
