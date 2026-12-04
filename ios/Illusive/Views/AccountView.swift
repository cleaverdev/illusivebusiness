import SwiftUI

struct AccountView: View {
    @Environment(Session.self) private var session
    @State private var firstName = ""
    @State private var lastName = ""
    @State private var phone = ""
    @State private var message: String?
    @State private var error: String?
    @State private var saving = false
    @State private var showDelete = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if let user = session.user {
                        Text(user.email).font(.subheadline).foregroundStyle(Color.inkMuted)
                    }
                    Panel(title: "Profil") {
                        HStack(spacing: 12) {
                            FormField(label: "Prénom") { TextField("", text: $firstName).textContentType(.givenName) }
                            FormField(label: "Nom") { TextField("", text: $lastName).textContentType(.familyName) }
                        }
                        FormField(label: "Téléphone (facultatif)") {
                            TextField("", text: $phone).textContentType(.telephoneNumber).keyboardType(.phonePad)
                        }
                        Text("Visible par les commerces dont vous avez la carte.").font(.footnote).foregroundStyle(Color.inkMuted)
                        ErrorText(message: error)
                        if let message { Text(message).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink) }
                        Button {
                            Task { await save() }
                        } label: {
                            if saving { ProgressView().tint(Color.cream) } else { Text("Enregistrer") }
                        }
                        .buttonStyle(PrimaryButtonStyle())
                        .disabled(saving || firstName.isEmpty || lastName.isEmpty)
                    }

                    Panel(title: "Informations") {
                        Link("Politique de confidentialité", destination: Config.privacyURL)
                        Link("Conditions d'utilisation", destination: Config.termsURL)
                    }
                    .font(.body.weight(.semibold))

                    Button("Se déconnecter") { Task { await session.signOut() } }
                        .buttonStyle(SecondaryButtonStyle())

                    Button("Supprimer mon compte", role: .destructive) { showDelete = true }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.redDeep)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 4)
                }
                .padding(20)
            }
            .background(Color.cream)
            .navigationTitle("Compte")
            .onAppear(perform: fill)
            .onChange(of: session.user) { fill() }
            .sheet(isPresented: $showDelete) { DeleteAccountView() }
        }
    }

    private func fill() {
        guard let u = session.user else { return }
        firstName = u.firstName
        lastName = u.lastName
        phone = u.phone ?? ""
    }

    private func save() async {
        struct R: Decodable { var user: User }
        saving = true
        defer { saving = false }
        do {
            let r: R = try await session.call {
                try await $0.send("PATCH", "me", body: ["firstName": firstName, "lastName": lastName, "phone": phone])
            }
            session.user = r.user
            error = nil
            message = "Profil enregistré."
        } catch {
            message = nil
            self.error = error.localizedDescription
        }
    }
}

/// Suppression définitive du compte (exigée par Apple), confirmée par le mot de passe.
struct DeleteAccountView: View {
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var password = ""
    @State private var confirm = ""
    @State private var error: String?
    @State private var busy = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Supprimer mon compte").font(.display(30)).foregroundStyle(Color.ink)
                    Text("Votre profil, vos cartes et leur historique sont effacés définitivement. Les commerces ne verront plus votre nom. Cette action est irréversible.")
                        .foregroundStyle(Color.inkMuted)
                    FormField(label: "Mot de passe") {
                        SecureField("", text: $password).textContentType(.password)
                    }
                    FormField(label: "Écrivez SUPPRIMER pour confirmer") {
                        TextField("", text: $confirm).textInputAutocapitalization(.characters).autocorrectionDisabled()
                    }
                    ErrorText(message: error)
                    Button {
                        Task { await submit() }
                    } label: {
                        if busy { ProgressView().tint(Color.cream) } else { Text("Supprimer définitivement") }
                    }
                    .buttonStyle(PrimaryButtonStyle(tint: .redDeep))
                    .disabled(busy || password.isEmpty || confirm != "SUPPRIMER")
                }
                .padding(20)
            }
            .background(Color.cream)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } } }
        }
    }

    private func submit() async {
        busy = true
        defer { busy = false }
        do {
            try await session.deleteAccount(password: password)
        } catch {
            self.error = error.localizedDescription
        }
    }
}
