import PassKit
import SwiftUI

/// Bouton officiel « Ajouter à Apple Wallet » (PKAddPassButton), sans modification du visuel d'Apple.
struct AddPassButton: UIViewRepresentable {
    var action: () -> Void

    func makeUIView(context: Context) -> PKAddPassButton {
        let button = PKAddPassButton(addPassButtonStyle: .black)
        button.addTarget(context.coordinator, action: #selector(Coordinator.tap), for: .touchUpInside)
        return button
    }

    func updateUIView(_ view: PKAddPassButton, context: Context) {
        context.coordinator.action = action
    }

    func makeCoordinator() -> Coordinator { Coordinator(action: action) }

    final class Coordinator: NSObject {
        var action: () -> Void
        init(action: @escaping () -> Void) { self.action = action }
        @objc func tap() { action() }
    }
}

/// Fenêtre système d'Apple qui ajoute le pass signé par le serveur.
struct AddPassSheet: UIViewControllerRepresentable {
    var pass: PKPass

    func makeUIViewController(context: Context) -> UIViewController {
        PKAddPassesViewController(pass: pass) ?? UIViewController()
    }

    func updateUIViewController(_ controller: UIViewController, context: Context) {}
}

struct IdentifiedPass: Identifiable {
    let id = UUID()
    let pass: PKPass
}
