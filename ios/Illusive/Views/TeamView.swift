import SwiftUI

/// Équipe : chaque membre a son propre compte, toutes les opérations sont signées.
struct TeamView: View {
    @Environment(Session.self) private var session
    @State private var team: Team?
    @State private var error: String?
    @State private var inviting = false
    @State private var editing: TeamMember?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Chaque membre utilise son propre compte : chaque passage validé est signé de son nom.")
                    .font(.subheadline).foregroundStyle(Color.inkMuted)
                ErrorText(message: error)
                if let team {
                    Panel(title: "Membres") {
                        VStack(spacing: 0) {
                            ForEach(team.members) { m in
                                if m.role == "owner" {
                                    MemberRow(member: m)
                                } else {
                                    Button { editing = m } label: { MemberRow(member: m) }
                                        .buttonStyle(.plain)
                                }
                                if m.id != team.members.last?.id { Divider().overlay(Color.rule) }
                            }
                        }
                    }
                    if !team.invitations.isEmpty {
                        Panel(title: "Invitations en attente") {
                            VStack(spacing: 0) {
                                ForEach(team.invitations) { i in
                                    HStack {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(i.email).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                                            Text("\(i.role == "manager" ? "Responsable" : "Employé") · expire \(i.expiresAt.formatted(.relative(presentation: .named)))")
                                                .font(.caption).foregroundStyle(Color.inkMuted)
                                        }
                                        Spacer()
                                        Button("Annuler", role: .destructive) { Task { await revoke(i) } }
                                            .font(.subheadline.weight(.semibold)).tint(Color.redDeep)
                                    }
                                    .padding(.vertical, 10)
                                }
                            }
                        }
                    }
                    if team.canInvite {
                        Button { inviting = true } label: { Label("Inviter un membre", systemImage: "person.badge.plus") }
                            .buttonStyle(PrimaryButtonStyle())
                    } else {
                        Text("Établissement en lecture seule : les invitations sont suspendues.").font(.footnote).foregroundStyle(Color.inkMuted)
                    }
                    if let limit = team.limit {
                        Text("Jusqu'à \(limit) membres dans cet établissement.").font(.footnote).foregroundStyle(Color.inkMuted)
                    }
                } else if error == nil {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 40)
                }
            }
            .padding(20)
        }
        .background(Color.cream)
        .navigationTitle("Équipe")
        .refreshable { await load() }
        .task { await load() }
        .sheet(isPresented: $inviting) {
            if let team { InviteSheet(options: team.permissions) { Task { await load() } } }
        }
        .sheet(item: $editing) { m in
            if let team { MemberSheet(member: m, options: team.permissions) { Task { await load() } } }
        }
    }

    private func load() async {
        do {
            team = try await session.call { try await $0.get("business/team") }
            error = nil
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func revoke(_ i: TeamInvitation) async {
        struct R: Decodable { var ok: Bool }
        do {
            let _: R = try await session.call { try await $0.send("DELETE", "business/team/invitations/\(i.id)") }
            await load()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

private struct MemberRow: View {
    var member: TeamMember

    var body: some View {
        HStack(spacing: 12) {
            Text(member.name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased())
                .font(.subheadline.weight(.heavy))
                .foregroundStyle(member.active ? Color.brandRed : Color.inkMuted)
                .frame(width: 40, height: 40)
                .background(member.active ? Color.redTint : Color.panelSunk, in: .circle)
            VStack(alignment: .leading, spacing: 2) {
                Text(member.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color.ink)
                Text(member.active ? member.roleLabel : "Accès retiré")
                    .font(.caption.weight(.semibold)).foregroundStyle(member.active ? Color.inkMuted : Color.redDeep)
                Text(member.lastOperationAt.map { "Dernière opération \($0.formatted(.relative(presentation: .named)))" } ?? "Aucune opération")
                    .font(.caption).foregroundStyle(Color.inkMuted)
            }
            Spacer()
            if member.role != "owner" { Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Color.inkMuted) }
        }
        .padding(.vertical, 10)
        .contentShape(Rectangle())
    }
}

/// Choix du rôle et des droits, partagé par l'invitation et la modification.
private struct RolePicker: View {
    @Binding var role: String
    @Binding var permissions: Set<String>
    var options: [PermissionOption]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Picker("Rôle", selection: $role) {
                Text("Employé").tag("employee")
                Text("Responsable").tag("manager")
            }
            .pickerStyle(.segmented)
            if role == "manager" {
                Text("Un responsable a tous les droits sauf l'équipe et les réglages, réservés au propriétaire.")
                    .font(.footnote).foregroundStyle(Color.inkMuted)
            } else {
                VStack(spacing: 0) {
                    ForEach(options) { o in
                        Toggle(isOn: Binding(
                            get: { o.locked || permissions.contains(o.id) },
                            set: { on in if on { permissions.insert(o.id) } else { permissions.remove(o.id) } }
                        )) {
                            Text(o.label).font(.subheadline).foregroundStyle(Color.ink)
                        }
                        .disabled(o.locked)
                        .tint(Color.brandRed)
                        .padding(.vertical, 6)
                    }
                }
            }
        }
    }
}

private struct InviteSheet: View {
    var options: [PermissionOption]
    var onDone: () -> Void
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var role = "employee"
    @State private var permissions: Set<String> = ["scan", "customers.read"]
    @State private var busy = false
    @State private var error: String?
    @State private var link: URL?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    if let link {
                        Image(systemName: "paperplane.circle.fill").font(.system(size: 52)).foregroundStyle(Color.brandRed)
                        Text("Invitation prête").font(.display(32)).foregroundStyle(Color.ink)
                        Text("Envoyez ce lien à \(email). Il est valable 7 jours : la personne crée son compte, puis se connecte à l'app.")
                            .font(.subheadline).foregroundStyle(Color.inkMuted)
                        ShareLink(item: link, message: Text("Rejoignez l'équipe de \(session.business?.establishment.name ?? "notre établissement") sur Illusive :")) {
                            Label("Envoyer l'invitation", systemImage: "square.and.arrow.up")
                        }
                        .buttonStyle(PrimaryButtonStyle())
                        Button("Terminé") { dismiss() }.buttonStyle(SecondaryButtonStyle())
                    } else {
                        Text("Inviter un membre").font(.display(32)).foregroundStyle(Color.ink)
                        FormField(label: "E-mail") {
                            TextField("", text: $email, prompt: Text("prenom@exemple.fr"))
                                .keyboardType(.emailAddress).textContentType(.emailAddress)
                                .textInputAutocapitalization(.never).autocorrectionDisabled()
                        }
                        RolePicker(role: $role, permissions: $permissions, options: options)
                        ErrorText(message: error)
                        Button {
                            Task { await invite() }
                        } label: {
                            if busy { ProgressView().tint(Color.cream) } else { Text("Créer l'invitation") }
                        }
                        .buttonStyle(PrimaryButtonStyle())
                        .disabled(email.isEmpty || busy)
                    }
                }
                .padding(24)
            }
            .background(Color.cream)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(link == nil ? "Annuler" : "Fermer") { dismiss() } } }
        }
    }

    private func invite() async {
        busy = true
        defer { busy = false }
        struct R: Decodable { var email: String; var link: URL }
        do {
            let r: R = try await session.call {
                try await $0.send("POST", "business/team", body: ["email": email, "role": role, "permissions": Array(permissions)])
            }
            Haptics.success()
            withAnimation { link = r.link }
            onDone()
        } catch {
            self.error = error.localizedDescription
        }
    }
}

private struct MemberSheet: View {
    var member: TeamMember
    var options: [PermissionOption]
    var onDone: () -> Void
    @Environment(Session.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var role: String
    @State private var permissions: Set<String>
    @State private var busy = false
    @State private var error: String?
    @State private var confirm = false

    init(member: TeamMember, options: [PermissionOption], onDone: @escaping () -> Void) {
        self.member = member
        self.options = options
        self.onDone = onDone
        _role = State(initialValue: member.role)
        _permissions = State(initialValue: Set(member.permissions))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(member.name).font(.display(30)).foregroundStyle(Color.ink)
                        Text(member.email).font(.subheadline).foregroundStyle(Color.inkMuted)
                    }
                    if member.active {
                        RolePicker(role: $role, permissions: $permissions, options: options)
                        Button("Enregistrer les droits") { Task { await update(["intent": "update", "role": role, "permissions": Array(permissions)]) } }
                            .buttonStyle(PrimaryButtonStyle())
                            .disabled(busy)
                    }
                    ErrorText(message: error)
                    Button(member.active ? "Retirer l'accès" : "Rétablir l'accès") {
                        if member.active { confirm = true } else { Task { await update(["intent": "reactivate"]) } }
                    }
                    .buttonStyle(SecondaryButtonStyle())
                    .foregroundStyle(member.active ? Color.redDeep : Color.ink)
                    .disabled(busy)
                }
                .padding(24)
            }
            .background(Color.cream)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Annuler") { dismiss() } } }
            .confirmationDialog("Retirer l'accès de \(member.name) ?", isPresented: $confirm, titleVisibility: .visible) {
                Button("Retirer l'accès", role: .destructive) { Task { await update(["intent": "deactivate"]) } }
            } message: {
                Text("Cette personne ne pourra plus scanner ni voir vos clients. L'historique de ses opérations est conservé.")
            }
        }
    }

    private func update(_ body: [String: Any]) async {
        busy = true
        defer { busy = false }
        struct R: Decodable { var message: String }
        do {
            let _: R = try await session.call { try await $0.send("PATCH", "business/team/\(member.id)", body: body) }
            Haptics.success()
            onDone()
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}
