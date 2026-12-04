import SwiftUI

struct LoginView: View {
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?
    @State private var busy = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("Connexion").font(.display(34)).foregroundStyle(Color.ink)
                FormField(label: "E-mail") {
                    TextField("vous@exemple.fr", text: $email)
                        .textContentType(.username)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
                FormField(label: "Mot de passe") {
                    SecureField("", text: $password).textContentType(.password)
                }
                ErrorText(message: error)
                Button {
                    Task { await submit() }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Se connecter") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(busy || email.isEmpty || password.isEmpty)
            }
            .padding(24)
        }
        .background(Color.cream)
        .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { dismiss() } } }
    }

    private func submit() async {
        busy = true
        defer { busy = false }
        do {
            try await session.signIn(email: email, password: password)
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

struct RegisterView: View {
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var firstName = ""
    @State private var lastName = ""
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?
    @State private var busy = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("Créer mon compte").font(.display(34)).foregroundStyle(Color.ink)
                Text("Un seul compte pour toutes les cartes Illusive. Les commerces dont vous ajoutez la carte verront votre nom et votre e-mail.")
                    .font(.subheadline).foregroundStyle(Color.inkMuted)
                HStack(spacing: 12) {
                    FormField(label: "Prénom") {
                        TextField("", text: $firstName).textContentType(.givenName)
                    }
                    FormField(label: "Nom") {
                        TextField("", text: $lastName).textContentType(.familyName)
                    }
                }
                FormField(label: "E-mail") {
                    TextField("vous@exemple.fr", text: $email)
                        .textContentType(.username)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
                FormField(label: "Mot de passe (10 caractères minimum)") {
                    SecureField("", text: $password).textContentType(.newPassword)
                }
                ErrorText(message: error)
                Button {
                    Task { await submit() }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Créer mon compte") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(busy || firstName.isEmpty || lastName.isEmpty || email.isEmpty || password.count < 10)

                Text("En créant un compte, vous acceptez les [conditions d'utilisation](\(Config.termsURL.absoluteString)) et la [politique de confidentialité](\(Config.privacyURL.absoluteString)).")
                    .font(.footnote)
                    .foregroundStyle(Color.inkMuted)
            }
            .padding(24)
        }
        .background(Color.cream)
        .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { dismiss() } } }
    }

    private func submit() async {
        busy = true
        defer { busy = false }
        do {
            try await session.register(email: email, password: password, firstName: firstName, lastName: lastName)
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}
