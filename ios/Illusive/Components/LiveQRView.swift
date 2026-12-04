import CoreImage.CIFilterBuiltins
import SwiftUI

/// QR à présenter au comptoir : usage unique, valable 2 minutes, renouvelé automatiquement.
/// Le code seul ne modifie rien : c'est l'employé qui valide le passage, côté serveur.
struct LiveQRView: View {
    var cardId: String
    @Environment(Session.self) private var session
    @Environment(\.scenePhase) private var scenePhase
    @State private var code: String?
    @State private var expiresAt = Date.distantPast
    @State private var error: String?
    @State private var showManual = false

    var body: some View {
        VStack(spacing: 14) {
            ZStack {
                RoundedRectangle(cornerRadius: 14).fill(.white)
                if let code, let image = Self.qrImage(code) {
                    Image(uiImage: image)
                        .interpolation(.none)
                        .resizable()
                        .scaledToFit()
                        .padding(14)
                        .accessibilityLabel("QR code de votre carte, à présenter au comptoir")
                } else if error == nil {
                    ProgressView()
                }
            }
            .frame(width: 250, height: 250)
            .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(Color.rule, lineWidth: 1))

            if let error {
                ErrorText(message: error)
            } else {
                Text(code == nil ? "Préparation du code…" : "Présentez ce code au comptoir. Il change à chaque passage.")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
                    .multilineTextAlignment(.center)
            }

            HStack(spacing: 16) {
                if let code {
                    Button(showManual ? "Masquer le code" : "Code manuel") { showManual.toggle() }
                    if showManual {
                        Text(code.replacingOccurrences(of: "ILV1.", with: ""))
                            .font(.caption.monospaced())
                            .textSelection(.enabled)
                    }
                }
            }
            .font(.subheadline.weight(.semibold))
            .tint(Color.brandRed)

            Button("Nouveau code") { Task { await refresh() } }
                .font(.subheadline.weight(.semibold))
                .tint(Color.brandRed)
        }
        .frame(maxWidth: .infinity)
        .task(id: expiresAt) {
            // Renouvelle 15 s avant l'expiration.
            let delay = expiresAt == .distantPast ? 0 : max(0, expiresAt.timeIntervalSinceNow - 15)
            try? await Task.sleep(for: .seconds(delay))
            if !Task.isCancelled { await refresh() }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { Task { await refresh() } }
        }
    }

    private func refresh() async {
        do {
            let r: LiveCode = try await session.call { try await $0.send("POST", "cards/\(cardId)/qr") }
            error = nil
            code = r.code
            expiresAt = Date().addingTimeInterval(TimeInterval(r.expiresInSeconds))
        } catch {
            self.error = error.localizedDescription
        }
    }

    static func qrImage(_ text: String) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage?.transformed(by: CGAffineTransform(scaleX: 10, y: 10)),
              let cg = CIContext().createCGImage(output, from: output.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}
