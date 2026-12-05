import SwiftUI

/// Accueil du commerçant : une question par écran, puis création du commerce et de l'essai gratuit.
/// En mode « commerce seul », le compte existe déjà : on ne demande ni identité ni mot de passe.
struct OnboardingView: View {
    enum Mode { case newAccount, businessOnly }
    var mode: Mode = .newAccount
    var onClose: () -> Void

    @Environment(Session.self) private var session
    @Environment(\.openURL) private var openURL
    @State private var answers = OnboardingAnswers()
    @State private var index = 0
    @State private var forward = true
    @State private var busy = false
    @State private var error: String?
    @State private var done = false
    @FocusState private var focus: Field?

    enum Field { case firstName, lastName, business, city, email, password }
    enum Step { case name, business, type, referral, account }

    private var steps: [Step] {
        mode == .newAccount ? [.name, .business, .type, .referral, .account] : [.business, .type, .referral, .account]
    }
    private var step: Step { steps[index] }

    var body: some View {
        ZStack {
            Color.cream.ignoresSafeArea()
            if done {
                ReadyView(firstName: answers.firstName.isEmpty ? (session.business?.user.firstName ?? "") : answers.firstName)
                    .transition(.opacity)
            } else {
                VStack(spacing: 0) {
                    header
                    ScrollView {
                        content
                            .id(step)
                            .transition(.asymmetric(
                                insertion: .move(edge: forward ? .trailing : .leading).combined(with: .opacity),
                                removal: .move(edge: forward ? .leading : .trailing).combined(with: .opacity)
                            ))
                            .padding(.horizontal, 24)
                            .padding(.top, 28)
                    }
                    .scrollDismissesKeyboard(.interactively)
                    footer
                }
            }
        }
        .animation(.spring(response: 0.45, dampingFraction: 0.88), value: index)
        .animation(.easeInOut(duration: 0.4), value: done)
        .sensoryFeedback(.selection, trigger: index)
    }

    // ——— En-tête : retour et progression ———

    private var header: some View {
        HStack(spacing: 16) {
            Button {
                if index == 0 { onClose() } else { go(-1) }
            } label: {
                Image(systemName: index == 0 ? "xmark" : "chevron.left")
                    .font(.system(size: 17, weight: .bold))
                    .foregroundStyle(Color.ink)
                    .frame(width: 44, height: 44)
                    .background(Color.panel, in: .circle)
                    .overlay(Circle().strokeBorder(Color.rule, lineWidth: 1))
            }
            .accessibilityLabel(index == 0 ? "Fermer" : "Retour")

            HStack(spacing: 5) {
                ForEach(steps.indices, id: \.self) { i in
                    Capsule()
                        .fill(i <= index ? Color.brandRed : Color.rule)
                        .frame(height: 5)
                }
            }
            .animation(.easeOut(duration: 0.3), value: index)
            .accessibilityElement()
            .accessibilityLabel("Étape \(index + 1) sur \(steps.count)")
        }
        .padding(.horizontal, 20)
        .padding(.top, 8)
    }

    // ——— Questions ———

    @ViewBuilder private var content: some View {
        switch step {
        case .name:
            Question(kicker: "Faisons connaissance", title: "Comment vous appelez-vous ?") {
                FormField(label: "Prénom") {
                    TextField("Camille", text: $answers.firstName)
                        .textContentType(.givenName).focused($focus, equals: .firstName).submitLabel(.next)
                        .onSubmit { focus = .lastName }
                }
                FormField(label: "Nom") {
                    TextField("Martin", text: $answers.lastName)
                        .textContentType(.familyName).focused($focus, equals: .lastName).submitLabel(.next)
                        .onSubmit { if canContinue { go(1) } }
                }
            }
            .onAppear { focus = .firstName }
        case .business:
            Question(kicker: mode == .newAccount ? "Enchanté\(answers.firstName.isEmpty ? "" : ", \(answers.firstName)")" : "Votre commerce",
                     title: "Quel est le nom de votre commerce ?") {
                FormField(label: "Nom du commerce") {
                    TextField("Le Comptoir", text: $answers.business)
                        .textContentType(.organizationName).focused($focus, equals: .business).submitLabel(.next)
                        .onSubmit { focus = .city }
                }
                FormField(label: "Ville") {
                    TextField("Lyon", text: $answers.city)
                        .textContentType(.addressCity).focused($focus, equals: .city).submitLabel(.next)
                        .onSubmit { if canContinue { go(1) } }
                }
            }
            .onAppear { focus = .business }
        case .type:
            Question(kicker: answers.business.isEmpty ? "Votre activité" : answers.business, title: "Quel type de commerce ?") {
                ChoiceGrid(choices: Self.businessTypes, selection: $answers.businessType) { go(1) }
            }
            .onAppear { focus = nil }
        case .referral:
            Question(kicker: "Une dernière curiosité", title: "Comment avez-vous connu Illusive ?") {
                ChoiceGrid(choices: Self.referrals, selection: $answers.referralSource) { go(1) }
            }
            .onAppear { focus = nil }
        case .account:
            Question(kicker: "On y est presque",
                     title: mode == .newAccount ? "Créez votre accès." : "Ouvrez votre commerce.") {
                if mode == .newAccount {
                    FormField(label: "E-mail") {
                        TextField("vous@commerce.fr", text: $answers.email)
                            .textContentType(.username).keyboardType(.emailAddress)
                            .textInputAutocapitalization(.never).autocorrectionDisabled()
                            .focused($focus, equals: .email).submitLabel(.next)
                            .onSubmit { focus = .password }
                    }
                    FormField(label: "Mot de passe (10 caractères minimum)") {
                        SecureField("", text: $answers.password)
                            .textContentType(.newPassword).focused($focus, equals: .password)
                    }
                }
                Toggle(isOn: $answers.acceptTerms) {
                    Text("J'accepte les [conditions d'utilisation](\(Config.termsURL.absoluteString)) et la [politique de confidentialité](\(Config.privacyURL.absoluteString)).")
                        .font(.subheadline)
                        .foregroundStyle(Color.inkMuted)
                }
                .toggleStyle(CheckToggleStyle())
                .tint(Color.brandRed)
                ErrorText(message: error)
            }
            .onAppear { if mode == .newAccount { focus = .email } }
        }
    }

    // ——— Bouton principal ———

    @ViewBuilder private var footer: some View {
        let isChoice = step == .type || step == .referral
        VStack(spacing: 10) {
            if step == .account {
                Button {
                    Task { await submit() }
                } label: {
                    if busy { ProgressView().tint(Color.cream) } else { Text("Créer mon commerce") }
                }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!canContinue || busy)
            } else if isChoice {
                Button(step == .referral ? "Passer cette question" : "Continuer") { go(1) }
                    .buttonStyle(SecondaryButtonStyle())
                    .disabled(step == .type && answers.businessType == nil)
            } else {
                Button("Continuer") { go(1) }
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(!canContinue)
            }
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 12)
        .background(Color.cream)
    }

    private var canContinue: Bool {
        switch step {
        case .name: !answers.firstName.trimmed.isEmpty && !answers.lastName.trimmed.isEmpty
        case .business: answers.business.trimmed.count >= 2
        case .type: answers.businessType != nil
        case .referral: true
        case .account:
            answers.acceptTerms && (mode == .businessOnly || (answers.email.contains("@") && answers.password.count >= 10))
        }
    }

    private func go(_ delta: Int) {
        let next = index + delta
        guard steps.indices.contains(next) else { return }
        forward = delta > 0
        error = nil
        index = next
    }

    private func submit() async {
        busy = true
        defer { busy = false }
        focus = nil
        do {
            if mode == .newAccount { try await session.register(answers) } else { try await session.createBusiness(answers) }
            Haptics.success()
            done = true
            try? await Task.sleep(for: .seconds(2.4))
            onClose()
        } catch {
            Haptics.warning()
            self.error = error.localizedDescription
        }
    }

    // ——— Réponses proposées (mêmes valeurs que le serveur) ———

    static let businessTypes: [Choice] = [
        Choice(id: "cafe", label: "Café, bar", symbol: "cup.and.saucer.fill"),
        Choice(id: "boulangerie", label: "Boulangerie", symbol: "birthday.cake.fill"),
        Choice(id: "restaurant", label: "Restaurant", symbol: "fork.knife"),
        Choice(id: "beaute", label: "Coiffure, beauté", symbol: "scissors"),
        Choice(id: "boutique", label: "Boutique", symbol: "bag.fill"),
        Choice(id: "autre", label: "Autre", symbol: "storefront.fill"),
    ]

    static let referrals: [Choice] = [
        Choice(id: "bouche_a_oreille", label: "Bouche-à-oreille", symbol: "bubble.left.and.bubble.right.fill"),
        Choice(id: "instagram", label: "Instagram", symbol: "camera.fill"),
        Choice(id: "tiktok", label: "TikTok", symbol: "music.note"),
        Choice(id: "google", label: "Recherche Google", symbol: "magnifyingglass"),
        Choice(id: "commercant", label: "Un autre commerçant", symbol: "person.2.fill"),
        Choice(id: "autre", label: "Autre", symbol: "ellipsis"),
    ]
}

struct Choice: Identifiable, Hashable {
    var id: String
    var label: String
    var symbol: String
}

/// Titre de question, grand et serré, avec une petite accroche au-dessus.
private struct Question<Content: View>: View {
    var kicker: String
    var title: String
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 22) {
            VStack(alignment: .leading, spacing: 8) {
                Text(kicker.uppercased())
                    .font(.caption.weight(.bold))
                    .tracking(1.2)
                    .foregroundStyle(Color.brandRed)
                Text(title)
                    .font(.display(36))
                    .foregroundStyle(Color.ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
            VStack(alignment: .leading, spacing: 16) { content }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Grille de réponses : un toucher sélectionne et passe à la question suivante.
private struct ChoiceGrid: View {
    var choices: [Choice]
    @Binding var selection: String?
    var onPick: () -> Void

    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
            ForEach(choices) { choice in
                let selected = selection == choice.id
                Button {
                    selection = choice.id
                    Haptics.tap()
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.28) { onPick() }
                } label: {
                    VStack(alignment: .leading, spacing: 14) {
                        Image(systemName: choice.symbol)
                            .font(.system(size: 22, weight: .semibold))
                            .foregroundStyle(selected ? Color.cream : Color.brandRed)
                            .frame(width: 44, height: 44)
                            .background(selected ? Color.cream.opacity(0.18) : Color.redTint, in: .rect(cornerRadius: 12))
                        Text(choice.label)
                            .font(.headline)
                            .foregroundStyle(selected ? Color.cream : Color.ink)
                            .multilineTextAlignment(.leading)
                            .lineLimit(2)
                            .minimumScaleFactor(0.85)
                    }
                    .padding(16)
                    .frame(maxWidth: .infinity, minHeight: 132, maxHeight: 132, alignment: .topLeading)
                    .background(selected ? Color.brandRed : Color.panel, in: .rect(cornerRadius: 18))
                    .overlay(RoundedRectangle(cornerRadius: 18).strokeBorder(selected ? Color.brandRed : Color.rule, lineWidth: 1))
                    .scaleEffect(selected ? 1.03 : 1)
                    .animation(.spring(response: 0.3, dampingFraction: 0.6), value: selected)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
    }
}

/// Case à cocher carrée, plus lisible qu'un interrupteur pour une acceptation.
private struct CheckToggleStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: configuration.isOn ? "checkmark.square.fill" : "square")
                    .font(.system(size: 24))
                    .foregroundStyle(configuration.isOn ? Color.brandRed : Color.inkMuted)
                configuration.label
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .buttonStyle(.plain)
    }
}

/// Fin de l'accueil : le commerce est créé.
private struct ReadyView: View {
    var firstName: String
    @State private var shown = false

    var body: some View {
        ZStack {
            Color.brandRed.ignoresSafeArea()
            VStack(spacing: 22) {
                Image("Emblem")
                    .renderingMode(.template)
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(Color.cream)
                    .frame(width: 110, height: 110)
                    .scaleEffect(shown ? 1 : 0.4)
                    .rotationEffect(.degrees(shown ? 0 : -20))
                    .accessibilityHidden(true)
                Text(firstName.isEmpty ? "C'est prêt." : "C'est prêt,\n\(firstName).")
                    .font(.display(46))
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.cream)
                Text("Votre commerce est ouvert sur Illusive.\nPlace au premier scan.")
                    .font(.body)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.cream.opacity(0.85))
            }
            .padding(32)
            .opacity(shown ? 1 : 0)
            .offset(y: shown ? 0 : 20)
        }
        .onAppear { withAnimation(.spring(response: 0.7, dampingFraction: 0.65)) { shown = true } }
    }
}

extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}
