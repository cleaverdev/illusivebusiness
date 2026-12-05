import SwiftUI

/// Aperçu de la carte de fidélité aux couleurs du commerce, tel que le client la voit (Wallet et page web).
struct CardPreview: View {
    var kind: String
    var name: String
    var rewardLabel: String
    var required: Int
    var balance: Int
    var design: CardDesign
    var establishmentName: String
    /// Images choisies mais pas encore envoyées (aperçu immédiat).
    var localLogo: UIImage? = nil
    var localStrip: UIImage? = nil

    private var bg: Color { Color(hex: design.background) }
    private var fg: Color { Color(hex: design.foreground) }
    private var label: Color { Color(hex: design.label) }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center) {
                logo
                Spacer()
                Text(kind == "stamps" ? "TAMPONS" : "POINTS")
                    .font(.caption2.weight(.bold)).tracking(1)
                    .foregroundStyle(label)
            }
            .padding(.horizontal, 16).padding(.top, 14).padding(.bottom, 10)

            strip

            VStack(alignment: .leading, spacing: 12) {
                Text(name.isEmpty ? "Carte de fidélité" : name)
                    .font(.display(24))
                    .foregroundStyle(fg)
                    .lineLimit(2)
                if kind == "stamps" {
                    StampGrid(required: required, balance: balance, shape: design.stampShape, color: fg)
                } else {
                    HStack(alignment: .firstTextBaseline, spacing: 4) {
                        Text("\(balance)").font(.display(40)).monospacedDigit().foregroundStyle(fg)
                        Text("/ \(required) pts").font(.headline).foregroundStyle(label)
                    }
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text("RÉCOMPENSE").font(.caption2.weight(.bold)).tracking(1).foregroundStyle(label)
                    Text(rewardLabel.isEmpty ? "À définir" : rewardLabel)
                        .font(.subheadline.weight(.semibold)).foregroundStyle(fg)
                }
            }
            .padding(16)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(bg, in: .rect(cornerRadius: 20))
        .shadow(color: .black.opacity(0.14), radius: 14, y: 8)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Aperçu de la carte \(name). Récompense : \(rewardLabel).")
    }

    @ViewBuilder private var logo: some View {
        if let localLogo {
            Image(uiImage: localLogo).resizable().scaledToFit().frame(height: 28).frame(maxWidth: 140, alignment: .leading)
        } else if let url = design.logoUrl {
            AsyncImage(url: url) { $0.resizable().scaledToFit() } placeholder: { Color.clear }
                .frame(height: 28).frame(maxWidth: 140, alignment: .leading)
        } else {
            Text(design.logoText.isEmpty ? establishmentName : design.logoText)
                .font(.headline.weight(.heavy)).foregroundStyle(fg).lineLimit(1)
        }
    }

    @ViewBuilder private var strip: some View {
        if let localStrip {
            Image(uiImage: localStrip).resizable().scaledToFill()
                .frame(maxWidth: .infinity).frame(height: 96).clipped()
        } else if let url = design.stripUrl {
            AsyncImage(url: url) { $0.resizable().scaledToFill() } placeholder: { label.opacity(0.2) }
                .frame(maxWidth: .infinity).frame(height: 96).clipped()
        }
    }
}

struct StampGrid: View {
    var required: Int
    var balance: Int
    var shape: String
    var color: Color

    var body: some View {
        let count = min(max(required, 0), 50)
        let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: min(max(count, 1), 10))
        LazyVGrid(columns: columns, spacing: 8) {
            ForEach(0..<count, id: \.self) { i in
                stamp(filled: i < balance).aspectRatio(1, contentMode: .fit)
            }
        }
    }

    @ViewBuilder private func stamp(filled: Bool) -> some View {
        if shape == "square" {
            RoundedRectangle(cornerRadius: 4)
                .fill(filled ? color : .clear)
                .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(color, lineWidth: 2))
                .opacity(filled ? 1 : 0.55)
        } else {
            Circle()
                .fill(filled ? color : .clear)
                .overlay(Circle().strokeBorder(color, lineWidth: 2))
                .opacity(filled ? 1 : 0.55)
        }
    }
}

extension Color {
    /// « #RRGGBB » en sRGB, pour enregistrer une couleur choisie dans le sélecteur.
    var hexString: String {
        let ui = UIColor(self).resolvedColor(with: UITraitCollection(userInterfaceStyle: .light))
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        guard ui.getRed(&r, green: &g, blue: &b, alpha: &a) else { return "#000000" }
        let c = { (v: CGFloat) in Int((min(max(v, 0), 1) * 255).rounded()) }
        return String(format: "#%02X%02X%02X", c(r), c(g), c(b))
    }
}
