import SwiftUI

/// Face de la carte de fidélité, aux couleurs choisies par le commerce (même rendu que sur le site).
struct CardFaceView: View {
    var kind: String
    var name: String
    var rewardLabel: String
    var required: Int
    var balance: Int
    var design: CardDesign
    var establishmentName: String

    private var bg: Color { Color(hex: design.background) }
    private var fg: Color { Color(hex: design.foreground) }
    private var label: Color { Color(hex: design.label) }
    private var ready: Bool { balance >= required }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center) {
                logo
                Spacer()
                Text(kind == "stamps" ? "TAMPONS" : "POINTS")
                    .font(.caption.weight(.bold)).tracking(0.8)
                    .foregroundStyle(label)
            }
            Text(name.isEmpty ? "Carte de fidélité" : name)
                .font(.display(24))
                .foregroundStyle(fg)
                .lineLimit(2)
            if kind == "stamps" {
                StampsView(required: required, balance: balance, shape: design.stampShape, color: fg)
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text("\(balance)").font(.display(40)).monospacedDigit().foregroundStyle(fg)
                    Text("/ \(required) pts").font(.headline).foregroundStyle(label)
                }
            }
            VStack(alignment: .leading, spacing: 2) {
                Text("Récompense").font(.caption.weight(.semibold)).foregroundStyle(label)
                Text(ready ? "Disponible : \(rewardLabel)" : (rewardLabel.isEmpty ? "—" : rewardLabel))
                    .font(.subheadline.weight(.semibold)).foregroundStyle(fg)
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(bg, in: .rect(cornerRadius: 18))
        .shadow(color: .black.opacity(0.12), radius: 12, y: 6)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibility)
    }

    @ViewBuilder private var logo: some View {
        if let url = design.logoUrl {
            AsyncImage(url: url) { image in
                image.resizable().scaledToFit()
            } placeholder: {
                Color.clear
            }
            .frame(height: 30)
            .frame(maxWidth: 140, alignment: .leading)
        } else {
            Text(design.logoText.isEmpty ? establishmentName : design.logoText)
                .font(.headline.weight(.heavy))
                .foregroundStyle(fg)
                .lineLimit(1)
        }
    }

    private var accessibility: String {
        let progress = kind == "stamps" ? "\(balance) tampons sur \(required)" : "\(balance) points sur \(required)"
        return "\(name), \(establishmentName). \(progress). Récompense : \(rewardLabel)."
    }
}

struct StampsView: View {
    var required: Int
    var balance: Int
    var shape: String
    var color: Color

    var body: some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: min(max(required, 1), 10))
        LazyVGrid(columns: columns, spacing: 8) {
            ForEach(0..<max(required, 0), id: \.self) { i in
                stamp(filled: i < balance)
                    .aspectRatio(1, contentMode: .fit)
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

extension CardFaceView {
    init(card: Card) {
        self.init(kind: card.kind, name: card.name, rewardLabel: card.rewardLabel, required: card.required,
                  balance: card.balance, design: card.design, establishmentName: card.establishment.name)
    }
}
