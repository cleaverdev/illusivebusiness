import SwiftUI

/// Réglages : établissement, lien d'ajout de la carte pour les clients, compte et suppression.
struct SettingsView: View {
    @Environment(Session.self) private var session
    @Environment(\.openURL) private var openURL
    @State private var confirmSignOut = false
    @State private var deleting = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let b = session.business {
                        establishment(b)
                        customerAccess(b)
                        Panel(title: "Gérer") {
                            VStack(spacing: 0) {
                                navRow("Affiche du comptoir", "printer.fill") { PosterView() }
                                if b.can("settings.manage") { navRow("Établissement", "storefront.fill") { EstablishmentEditView() } }
                                if b.can("staff.manage") { navRow("Équipe", "person.2.badge.gearshape.fill") { TeamView() } }
                                if b.can("operations.read") { navRow("Historique des opérations", "clock.arrow.circlepath") { OperationsView() } }
                                if b.can("stats.read") { navRow("Statistiques", "chart.bar.fill") { StatsView() } }
                            }
                        }
                        Panel(title: "Compte") {
                            Text("\(b.user.firstName) \(b.user.lastName)").font(.headline).foregroundStyle(Color.ink)
                            Text("\(b.user.email) · \(b.roleLabel)").font(.subheadline).foregroundStyle(Color.inkMuted)
                        }
                    }
                    Panel(title: "Informations") {
                        linkRow("Politique de confidentialité", "hand.raised.fill", Config.privacyURL)
                        linkRow("Conditions d'utilisation", "doc.text.fill", Config.termsURL)
                    }
                    Button("Se déconnecter") { confirmSignOut = true }
                        .buttonStyle(SecondaryButtonStyle())
                        .confirmationDialog("Se déconnecter de cet iPhone ?", isPresented: $confirmSignOut, titleVisibility: .visible) {
                            Button("Se déconnecter", role: .destructive) { Task { await session.signOut() } }
                        }
                    Button("Supprimer mon compte") { deleting = true }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.redDeep)
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .padding(20)
            }
            .background(Color.cream)
            .navigationTitle("Réglages")
            .sheet(isPresented: $deleting) {
                NavigationStack { DeleteAccountView(isOwner: session.business?.role == "owner") }
            }
        }
    }

    private func establishment(_ b: Business) -> some View {
        Panel(title: "Établissement") {
            if b.establishments.count > 1 {
                Picker("Établissement", selection: Binding(
                    get: { b.establishment.id },
                    set: { id in Task { await session.choose(establishment: id) } }
                )) {
                    ForEach(b.establishments) { Text($0.name).tag($0.id) }
                }
                .pickerStyle(.menu)
                .tint(Color.brandRed)
            } else {
                Text(b.establishment.name).font(.headline).foregroundStyle(Color.ink)
            }
            if let city = b.establishment.city { Text(city).font(.subheadline).foregroundStyle(Color.inkMuted) }
            if !b.canOperate {
                Label("Établissement en lecture seule : le scan est désactivé.", systemImage: "lock.fill")
                    .font(.footnote.weight(.semibold)).foregroundStyle(Color.redDeep)
            }
        }
    }

    /// Les clients n'ont pas besoin de l'app : ce lien (et le QR de l'affiche) suffit pour ajouter la carte.
    private func customerAccess(_ b: Business) -> some View {
        Panel(title: "Pour vos clients") {
            HStack(alignment: .center, spacing: 14) {
                if let qr = QRCode.image(b.establishment.joinUrl.absoluteString) {
                    Image(uiImage: qr).interpolation(.none).resizable()
                        .frame(width: 92, height: 92)
                        .padding(6)
                        .background(.white, in: .rect(cornerRadius: 10))
                        .accessibilityLabel("QR code d'ajout de votre carte")
                }
                VStack(alignment: .leading, spacing: 6) {
                    Text("Vos clients scannent ce QR avec l'appareil photo de leur iPhone : aucune app à installer.")
                        .font(.footnote).foregroundStyle(Color.inkMuted)
                    Text("Code : \(b.establishment.joinCode)").font(.footnote.monospaced().weight(.semibold)).foregroundStyle(Color.ink)
                }
            }
            ShareLink(item: b.establishment.joinUrl, message: Text("Ajoutez la carte de fidélité de \(b.establishment.name) :")) {
                Label("Partager le lien de ma carte", systemImage: "square.and.arrow.up")
                    .font(.subheadline.weight(.semibold))
            }
            .tint(Color.brandRed)
        }
    }

    private func navRow<D: View>(_ title: String, _ symbol: String, @ViewBuilder destination: @escaping () -> D) -> some View {
        NavigationLink {
            destination()
        } label: {
            HStack {
                Label {
                    Text(title)
                } icon: {
                    Image(systemName: symbol).foregroundStyle(Color.brandRed).frame(width: 26)
                }
                .foregroundStyle(Color.ink)
                Spacer()
                Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Color.inkMuted)
            }
            .font(.subheadline.weight(.medium))
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func linkRow(_ title: String, _ symbol: String, _ url: URL) -> some View {
        Button { openURL(url) } label: {
            HStack {
                Label {
                    Text(title)
                } icon: {
                    Image(systemName: symbol).frame(width: 26)
                }
                .foregroundStyle(Color.ink)
                Spacer()
                Image(systemName: "arrow.up.right").font(.footnote.weight(.bold)).foregroundStyle(Color.inkMuted)
            }
            .font(.subheadline.weight(.medium))
            .frame(minHeight: 36)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

private struct DeleteAccountView: View {
    var isOwner: Bool
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var password = ""
    @State private var busy = false
    @State private var error: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Supprimer mon compte").font(.display(32)).foregroundStyle(Color.ink)
                Text(isOwner
                     ? "Votre compte et votre commerce seront supprimés définitivement : établissements, cartes, clients et historique. Vos clients ne pourront plus utiliser votre carte. Cette action est irréversible."
                     : "Votre compte sera supprimé définitivement. Cette action est irréversible.")
                    .font(.subheadline).foregroundStyle(Color.inkMuted)
                FormField(label: "Mot de passe") {
                    SecureField("", text: $password).textContentType(.password)
                }
                ErrorText(message: error)
                Button {
                    Task {
                        busy = true
                        defer { busy = false }
                        do {
                            try await session.deleteAccount(password: password)
                            dismiss()
                        } catch {
                            self.error = error.localizedDescription
                        }
                    }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Supprimer définitivement") }
                }
                .buttonStyle(PrimaryButtonStyle(tint: .redDeep))
                .disabled(password.isEmpty || busy)
            }
            .padding(24)
        }
        .background(Color.cream)
        .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } } }
    }
}
