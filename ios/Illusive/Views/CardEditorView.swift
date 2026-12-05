import PhotosUI
import SwiftUI

/// Éditeur de carte : aperçu en direct, contenu, couleurs, images, publication.
/// La version publiée ne change jamais tant que le brouillon n'est pas publié ; soldes et historique sont conservés.
struct CardEditorView: View {
    var cardId: String
    var onChange: () -> Void
    var onOpen: (String) -> Void
    @Environment(Session.self) private var session
    @State private var card: CardDetail?
    @State private var content: CardContent?
    @State private var saved: CardContent?
    @State private var error: String?
    @State private var notice: String?
    @State private var busy = false
    @State private var logoItem: PhotosPickerItem?
    @State private var stripItem: PhotosPickerItem?
    @State private var localLogo: UIImage?
    @State private var localStrip: UIImage?
    @State private var uploading: String?
    @State private var confirmArchive = false
    @State private var confirmDiscard = false

    private var canOperate: Bool { session.business?.canOperate != false }
    private var dirty: Bool { content != saved }
    private var archived: Bool { card?.status == "archived" }

    var body: some View {
        ScrollView {
            if let card, let binding = Binding($content) {
                VStack(alignment: .leading, spacing: 18) {
                    status(card)
                    preview(card, binding.wrappedValue)
                    Group {
                        essentials(card, binding)
                        appearance(card, binding)
                        details(card, binding)
                    }
                    .disabled(archived)
                    if let notice { Label(notice, systemImage: "checkmark.circle.fill").font(.subheadline).foregroundStyle(Color.ink) }
                    ErrorText(message: error)
                    if !archived { actions(card, binding.wrappedValue) }
                }
                .padding(20)
            } else if let error {
                ErrorText(message: error).padding(20)
            } else {
                ProgressView().frame(maxWidth: .infinity).padding(.top, 80)
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.cream)
        .navigationTitle(content?.name.isEmpty == false ? content!.name : "Carte")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { ToolbarItem(placement: .primaryAction) { menu } }
        .task { await load() }
        .onChange(of: logoItem) { _, item in Task { await upload(item, kind: "logo") } }
        .onChange(of: stripItem) { _, item in Task { await upload(item, kind: "strip") } }
        .confirmationDialog(archived ? "Restaurer cette carte ?" : "Archiver cette carte ?", isPresented: $confirmArchive, titleVisibility: .visible) {
            Button(archived ? "Restaurer" : "Archiver", role: archived ? nil : .destructive) { Task { await archive(!archived) } }
        } message: {
            Text(archived ? "Elle redevient utilisable au comptoir." : "Plus d'inscription ni de scan. Les clients la voient comme terminée, leur historique est conservé.")
        }
        .confirmationDialog("Abandonner les modifications ?", isPresented: $confirmDiscard, titleVisibility: .visible) {
            Button("Abandonner", role: .destructive) { Task { await discard() } }
        } message: {
            Text("La version publiée reste en place.")
        }
    }

    // MARK: Sections

    @ViewBuilder private func status(_ card: CardDetail) -> some View {
        let (text, symbol, strong): (String, String, Bool) = {
            if card.status == "archived" { return ("Carte archivée : restaurez-la pour la modifier.", "archivebox.fill", true) }
            if card.published == nil { return ("Brouillon : publiez la carte pour que vos clients puissent l'ajouter.", "pencil.circle.fill", true) }
            if card.draft != nil { return ("Modifications non publiées. Vos \(card.members) client\(card.members > 1 ? "s" : "") voient encore l'ancienne version.", "clock.fill", true) }
            return ("En service · \(card.members) client\(card.members > 1 ? "s" : "")", "checkmark.seal.fill", false)
        }()
        Label(text, systemImage: symbol)
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(strong ? Color.redDeep : Color.ink)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(strong ? Color.redTint : Color.panel, in: .rect(cornerRadius: 12))
    }

    private func preview(_ card: CardDetail, _ c: CardContent) -> some View {
        let required = (card.kind == "stamps" ? c.stampsRequired : c.pointsRequired) ?? 0
        return VStack(alignment: .leading, spacing: 6) {
            CardPreview(kind: card.kind, name: c.name, rewardLabel: c.rewardLabel, required: required,
                        balance: card.kind == "stamps" ? min(3, required) : required / 3, design: c.design,
                        establishmentName: session.business?.establishment.name ?? "",
                        localLogo: localLogo, localStrip: localStrip)
            Text("Aperçu avec un solde d'exemple.").font(.caption).foregroundStyle(Color.inkMuted)
        }
    }

    private func essentials(_ card: CardDetail, _ c: Binding<CardContent>) -> some View {
        Panel(title: "L'essentiel") {
            VStack(alignment: .leading, spacing: 14) {
                FormField(label: "Nom de la carte") {
                    TextField("", text: limited(c.name, 40), prompt: Text("Carte café"))
                }
                FormField(label: "Récompense") {
                    TextField("", text: limited(c.rewardLabel, 60), prompt: Text("Un café offert"))
                }
                if card.kind == "stamps" {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Tampons pour la récompense").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                            Text("Entre 1 et 50").font(.caption).foregroundStyle(Color.inkMuted)
                        }
                        Spacer()
                        Stepper(value: Binding(get: { c.wrappedValue.stampsRequired ?? 10 }, set: { c.wrappedValue.stampsRequired = $0 }), in: 1...50) {
                            Text("\(c.wrappedValue.stampsRequired ?? 10)").font(.display(26)).monospacedDigit().foregroundStyle(Color.ink)
                        }
                        .fixedSize()
                    }
                } else {
                    HStack(alignment: .bottom, spacing: 12) {
                        FormField(label: "Points requis") {
                            TextField("100", value: c.pointsRequired, format: .number).keyboardType(.numberPad)
                        }
                        FormField(label: "Points par euro") {
                            TextField("1", value: c.pointsPerEuro, format: .number).keyboardType(.decimalPad)
                        }
                    }
                }
            }
        }
    }

    private func appearance(_ card: CardDetail, _ c: Binding<CardContent>) -> some View {
        Panel(title: "Apparence") {
            VStack(alignment: .leading, spacing: 16) {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 10) {
                        ForEach(Self.palettes, id: \.0) { p in
                            let on = c.wrappedValue.design.background == p.0 && c.wrappedValue.design.foreground == p.1
                            Button {
                                Haptics.tap()
                                withAnimation(.snappy) {
                                    c.wrappedValue.design.background = p.0
                                    c.wrappedValue.design.foreground = p.1
                                    c.wrappedValue.design.label = p.2
                                }
                            } label: {
                                ZStack {
                                    Circle().fill(Color(hex: p.0))
                                    Circle().fill(Color(hex: p.1)).frame(width: 16, height: 16)
                                }
                                .frame(width: 44, height: 44)
                                .overlay(Circle().strokeBorder(on ? Color.ink : Color.rule, lineWidth: on ? 3 : 1).padding(-4))
                                .padding(4)
                            }
                            .accessibilityLabel("Palette \(p.3)")
                            .accessibilityAddTraits(on ? .isSelected : [])
                        }
                    }
                }
                colorRow("Fond", c.design.background)
                colorRow("Texte", c.design.foreground)
                colorRow("Intitulés", c.design.label)
                if ColorMath.contrast(c.wrappedValue.design.background, c.wrappedValue.design.foreground) < 3 {
                    Label("Texte peu lisible sur ce fond : choisissez des couleurs plus contrastées.", systemImage: "eye.trianglebadge.exclamationmark")
                        .font(.footnote.weight(.semibold)).foregroundStyle(Color.redDeep)
                }
                if card.kind == "stamps" {
                    Picker("Forme des tampons", selection: c.design.stampShape) {
                        Text("Tampons ronds").tag("round")
                        Text("Tampons carrés").tag("square")
                    }
                    .pickerStyle(.segmented)
                }
                Divider().overlay(Color.rule)
                imageRow(title: "Logo", hint: "PNG transparent de préférence", item: $logoItem, kind: "logo",
                         has: c.wrappedValue.design.logoMediaId != nil) {
                    c.wrappedValue.design.logoMediaId = nil
                    c.wrappedValue.design.logoUrl = nil
                    localLogo = nil
                }
                if c.wrappedValue.design.logoMediaId == nil {
                    FormField(label: "Texte à la place du logo") {
                        TextField("", text: limited(c.design.logoText, 30), prompt: Text(session.business?.establishment.name ?? ""))
                    }
                }
                imageRow(title: "Bannière", hint: "Photo en largeur, sous l'en-tête de la carte", item: $stripItem, kind: "strip",
                         has: c.wrappedValue.design.stripMediaId != nil) {
                    c.wrappedValue.design.stripMediaId = nil
                    c.wrappedValue.design.stripUrl = nil
                    localStrip = nil
                }
            }
        }
    }

    private func details(_ card: CardDetail, _ c: Binding<CardContent>) -> some View {
        Panel(title: "Détails pour vos clients") {
            VStack(alignment: .leading, spacing: 14) {
                FormField(label: "Description (facultatif)") {
                    TextField("", text: limited(c.description, 300), prompt: Text(card.kind == "stamps" ? "Un tampon à chaque passage." : "1 point par euro dépensé."), axis: .vertical)
                        .lineLimit(2...5).padding(.vertical, 12)
                }
                FormField(label: "Conditions (facultatif)") {
                    TextField("", text: limited(c.terms, 1000), prompt: Text("Une récompense par passage, non cumulable."), axis: .vertical)
                        .lineLimit(2...8).padding(.vertical, 12)
                }
                if session.business?.can("settings.manage") == true {
                    Divider().overlay(Color.rule)
                    NavigationLink { NearbyView() } label: {
                        HStack(spacing: 10) {
                            Image(systemName: "location.fill").foregroundStyle(Color.brandRed)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Rappel de proximité").font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                Text(session.business?.establishment.nearbyMessage == nil
                                     ? "Désactivé · message à vos clients quand ils passent devant"
                                     : "Activé pour toutes les cartes de l'établissement")
                                    .font(.caption).foregroundStyle(Color.inkMuted).multilineTextAlignment(.leading)
                            }
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Color.inkMuted)
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func actions(_ card: CardDetail, _ c: CardContent) -> some View {
        let problems = c.problems(kind: card.kind)
        let canPublish = canOperate && problems.isEmpty && (dirty || card.draft != nil) && uploading == nil
        return VStack(alignment: .leading, spacing: 10) {
            if dirty || card.draft != nil {
            if !problems.isEmpty && (dirty || card.draft != nil) {
                VStack(alignment: .leading, spacing: 4) {
                    ForEach(problems, id: \.self) { Label($0, systemImage: "exclamationmark.circle").font(.footnote) }
                }
                .foregroundStyle(Color.redDeep)
            }
            Button {
                Task { await save(publish: true) }
            } label: {
                if busy { ProgressView().tint(Color.cream) } else { Text(card.published == nil ? "Publier la carte" : "Publier les modifications") }
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(!canPublish || busy)
            Button("Enregistrer le brouillon") { Task { await save(publish: false) } }
                .buttonStyle(SecondaryButtonStyle())
                .disabled(!dirty || busy || uploading != nil)
            }
            if !canOperate {
                Text("Établissement en lecture seule : la publication est suspendue.").font(.footnote).foregroundStyle(Color.inkMuted)
            }
        }
    }

    private var menu: some View {
        Menu {
            if let card {
                if !archived {
                    Button { Task { await duplicate() } } label: { Label("Dupliquer", systemImage: "plus.square.on.square") }
                        .disabled(!canOperate)
                    if card.draft != nil && card.published != nil {
                        Button { confirmDiscard = true } label: { Label("Abandonner les modifications", systemImage: "arrow.uturn.backward") }
                    }
                }
                Button(role: archived ? nil : .destructive) { confirmArchive = true } label: {
                    Label(archived ? "Restaurer la carte" : "Archiver la carte", systemImage: archived ? "arrow.up.bin" : "archivebox")
                }
            }
        } label: {
            Image(systemName: "ellipsis")
        }
        .accessibilityLabel("Plus d'actions")
    }

    // MARK: Éléments

    private func colorRow(_ title: String, _ hex: Binding<String>) -> some View {
        ColorPicker(selection: Binding(get: { Color(hex: hex.wrappedValue) }, set: { hex.wrappedValue = $0.hexString }), supportsOpacity: false) {
            HStack {
                Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                Spacer()
                Text(hex.wrappedValue).font(.footnote.monospaced()).foregroundStyle(Color.inkMuted)
            }
        }
    }

    private func imageRow(title: String, hint: String, item: Binding<PhotosPickerItem?>, kind: String, has: Bool, remove: @escaping () -> Void) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                Text(hint).font(.caption).foregroundStyle(Color.inkMuted)
            }
            Spacer()
            if uploading == kind {
                ProgressView()
            } else {
                if has {
                    Button(role: .destructive, action: remove) { Image(systemName: "trash") }
                        .accessibilityLabel("Retirer \(title.lowercased())")
                        .tint(Color.redDeep)
                }
                PhotosPicker(selection: item, matching: .images) {
                    Text(has ? "Changer" : "Choisir")
                        .font(.subheadline.weight(.semibold))
                        .padding(.horizontal, 14).padding(.vertical, 8)
                        .background(Color.redTint, in: .capsule)
                        .foregroundStyle(Color.redDeep)
                }
            }
        }
    }

    private func limited(_ text: Binding<String>, _ max: Int) -> Binding<String> {
        Binding(get: { text.wrappedValue }, set: { text.wrappedValue = String($0.prefix(max)) })
    }

    /// Fond, texte, intitulés, nom (lisibles : contraste vérifié).
    static let palettes: [(String, String, String, String)] = [
        ("#CE2C37", "#F5EFDC", "#F3D9D2", "rouge et crème"),
        ("#2A1416", "#F5EFDC", "#D9C9A8", "brun et crème"),
        ("#1F3A5F", "#FFFFFF", "#BFD0E6", "bleu nuit"),
        ("#2F5D3A", "#F5EFDC", "#CFE0C8", "vert sapin"),
        ("#F5EFDC", "#2A1416", "#8A6D5B", "crème et brun"),
        ("#111111", "#FFFFFF", "#BDBDBD", "noir et blanc"),
        ("#E8B04B", "#2A1416", "#5C4318", "moutarde"),
        ("#F2C4CE", "#5A1E2B", "#8E4A5A", "rose poudré"),
    ]

    // MARK: Réseau

    private func apply(_ detail: CardDetail?) {
        guard let detail else { return }
        card = detail
        content = detail.current
        saved = detail.current
        localLogo = nil
        localStrip = nil
    }

    private func load() async {
        struct R: Decodable { var card: CardDetail }
        do {
            let r: R = try await session.call { try await $0.get("business/cards/\(cardId)") }
            apply(r.card)
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func save(publish: Bool) async {
        guard let content else { return }
        busy = true
        error = nil
        notice = nil
        defer { busy = false }
        struct R: Decodable { var card: CardDetail?; var message: String }
        do {
            let r: R = try await session.call {
                try await $0.send("PUT", "business/cards/\(cardId)", body: ["content": content.payload, "publish": publish])
            }
            apply(r.card)
            notice = r.message
            if publish { Haptics.success() }
            onChange()
            if publish { await session.loadBusiness() }
        } catch {
            Haptics.warning()
            self.error = error.localizedDescription
            await load()
        }
    }

    private func upload(_ item: PhotosPickerItem?, kind: String) async {
        guard let item else { return }
        uploading = kind
        error = nil
        defer {
            uploading = nil
            if kind == "logo" { logoItem = nil } else { stripItem = nil }
        }
        guard let data = try? await item.loadTransferable(type: Data.self), let image = UIImage(data: data) else {
            error = "Image illisible. Essayez une autre photo."
            return
        }
        // Les PNG gardent leur transparence (logos) ; les photos partent en JPEG.
        let isPNG = data.starts(with: [0x89, 0x50, 0x4E, 0x47])
        let file = isPNG ? data : (image.jpegData(compressionQuality: 0.88) ?? data)
        guard file.count <= 5 * 1024 * 1024 else {
            error = "Image trop lourde (5 Mo maximum)."
            return
        }
        struct R: Decodable { var id: String; var url: URL }
        do {
            let r: R = try await session.call {
                try await $0.upload("business/media", fields: ["kind": kind], file: file,
                                    filename: isPNG ? "image.png" : "image.jpg", mimeType: isPNG ? "image/png" : "image/jpeg")
            }
            if kind == "logo" {
                content?.design.logoMediaId = r.id
                content?.design.logoUrl = r.url
                localLogo = image
            } else {
                content?.design.stripMediaId = r.id
                content?.design.stripUrl = r.url
                localStrip = image
            }
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func discard() async {
        struct R: Decodable { var card: CardDetail? }
        do {
            let r: R = try await session.call { try await $0.send("POST", "business/cards/\(cardId)/discard") }
            apply(r.card)
            notice = "Modifications abandonnées : la version publiée reste en place."
            onChange()
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func archive(_ value: Bool) async {
        struct R: Decodable { var card: CardDetail? }
        do {
            let r: R = try await session.call { try await $0.send("POST", "business/cards/\(cardId)/archive", body: ["archived": value]) }
            apply(r.card)
            notice = value ? "Carte archivée. L'historique des clients est conservé." : "Carte restaurée."
            onChange()
            await session.loadBusiness()
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func duplicate() async {
        struct R: Decodable { var id: String }
        do {
            let r: R = try await session.call { try await $0.send("POST", "business/cards/\(cardId)/duplicate") }
            onChange()
            onOpen(r.id)
        } catch {
            self.error = error.localizedDescription
        }
    }
}
