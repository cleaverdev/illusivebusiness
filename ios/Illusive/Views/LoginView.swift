import SwiftUI

struct LoginView: View {
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?
    @State private var busy = false
    @FocusState private var focus: Bool?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("BON RETOUR")
                        .font(.caption.weight(.bold)).tracking(1.2).foregroundStyle(Color.brandRed)
                    Text("Connexion à votre commerce").font(.display(34)).foregroundStyle(Color.ink)
                }
                FormField(label: "E-mail") {
                    TextField("vous@commerce.fr", text: $email)
                        .textContentType(.username)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focus, equals: true)
                }
                FormField(label: "Mot de passe") {
                    SecureField("", text: $password).textContentType(.password)
                        .submitLabel(.go)
                        .onSubmit { Task { await submit() } }
                }
                ErrorText(message: error)
                Button {
                    Task { await submit() }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Se connecter") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(busy || email.isEmpty || password.isEmpty)
                Text("Le même compte que sur le site Illusive Business. Vos employés utilisent le compte avec lequel ils ont accepté leur invitation.")
                    .font(.footnote)
                    .foregroundStyle(Color.inkMuted)
            }
            .padding(24)
        }
        .background(Color.cream)
        .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { dismiss() } } }
        .onAppear { focus = true }
    }

    private func submit() async {
        guard !busy, !email.isEmpty, !password.isEmpty else { return }
        busy = true
        defer { busy = false }
        do {
            try await session.signIn(email: email, password: password)
            dismiss()
        } catch {
            Haptics.warning()
            self.error = error.localizedDescription
        }
    }
}
