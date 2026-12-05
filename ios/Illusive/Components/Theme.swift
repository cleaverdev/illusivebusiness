import CoreImage.CIFilterBuiltins
import SwiftUI

/// Couleurs Illusive : crème et rouge de la marque, encre brun-rouge.
extension Color {
    static let cream = Color(hex: "#F5EFDC")
    static let brandRed = Color(hex: "#CE2C37")
    static let redDeep = Color(hex: "#A81F2A")
    static let redTint = Color(hex: "#F3D9D2")
    static let panel = Color(hex: "#FBF8EF")
    static let panelSunk = Color(hex: "#EFE7CF")
    static let rule = Color(hex: "#E2D6BD")
    static let ink = Color(hex: "#2A1416")
    static let inkMuted = Color(hex: "#6E5452")

    init(hex: String) {
        var s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
        if s.count == 3 { s = s.map { "\($0)\($0)" }.joined() }
        let v = UInt64(s, radix: 16) ?? 0
        self.init(
            .sRGB,
            red: Double((v >> 16) & 0xFF) / 255,
            green: Double((v >> 8) & 0xFF) / 255,
            blue: Double(v & 0xFF) / 255
        )
    }
}

extension Font {
    /// Titres : graisse forte et chasse resserrée, dans l'esprit de la typographie du site.
    static func display(_ size: CGFloat) -> Font {
        .system(size: size, weight: .heavy).width(.condensed)
    }
}

struct PrimaryButtonStyle: ButtonStyle {
    var tint: Color = .brandRed
    var label: Color = .cream
    var pressed: Color = .redDeep
    @Environment(\.isEnabled) private var isEnabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity, minHeight: 54)
            .foregroundStyle(label)
            .background(configuration.isPressed ? pressed : tint, in: .rect(cornerRadius: 14))
            .opacity(isEnabled ? 1 : 0.4)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
    }
}

struct SecondaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(isEnabled ? 1 : 0.4)
            .font(.headline)
            .frame(maxWidth: .infinity, minHeight: 54)
            .foregroundStyle(Color.ink)
            .background(configuration.isPressed ? Color.panelSunk : Color.panel, in: .rect(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 0.7), value: configuration.isPressed)
    }
}

/// Champ de formulaire sur fond panneau, avec intitulé au-dessus.
struct FormField<Content: View>: View {
    var label: String
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
            content
                .padding(.horizontal, 14)
                .frame(minHeight: 50)
                .background(Color.panel, in: .rect(cornerRadius: 10))
                .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(Color.rule, lineWidth: 1))
        }
    }
}

struct ErrorText: View {
    var message: String?
    var body: some View {
        if let message {
            Label(message, systemImage: "exclamationmark.circle.fill")
                .font(.subheadline)
                .foregroundStyle(Color.redDeep)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityLabel("Erreur : \(message)")
        }
    }
}

/// Section en panneau clair, comme les blocs de l'espace client du site.
struct Panel<Content: View>: View {
    var title: String?
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let title { Text(title).font(.headline).foregroundStyle(Color.ink) }
            content
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.panel, in: .rect(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))
    }
}

/// QR code généré sur l'appareil.
enum QRCode {
    static func image(_ text: String) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage?.transformed(by: CGAffineTransform(scaleX: 10, y: 10)),
              let cg = CIContext().createCGImage(output, from: output.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}

/// Retour haptique léger, sans dépendre d'une vue.
@MainActor
enum Haptics {
    static func success() { UINotificationFeedbackGenerator().notificationOccurred(.success) }
    static func warning() { UINotificationFeedbackGenerator().notificationOccurred(.warning) }
    static func tap() { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
}
