/**
 * 📝 FORMULARIO DE NUEVOS MENSAJES
 * Sistema para crear mensajes románticos, etiquetar usuarios y notificarles.
 */

class FormularioMensajes {
    constructor() {
        this.availableUsers = [];
        this.selectedTaggedIds = new Set();
        this.usersLoaded = false;
        this.init();
    }

    init() {
        this.crearBotonFormulario();
        this.crearModal();
        this.bindEventos();
        this.cargarMensajesGuardados();
    }

    crearBotonFormulario() {
        // Verificar si ya existe
        if (document.querySelector('.btn-formulario')) return;

        const dockSlot = document.getElementById('dockSlotFormulario');
        const boton = document.createElement('button');
        boton.className = dockSlot ? 'btn-formulario dock-btn dock-btn-primary' : 'btn-formulario';
        boton.innerHTML = dockSlot
            ? `
                <span class="icono-formulario dock-icon" aria-hidden="true"><i class="fa-solid fa-pen-nib"></i></span>
                <span class="texto-formulario dock-label">Escribir</span>
            `
            : `
                <span class="icono-formulario" aria-hidden="true"><i class="fa-solid fa-pen-nib"></i></span>
                <span class="texto-formulario">Agregar Mensaje</span>
            `;
        boton.title = 'Escribe tu propio mensaje romántico';

        (dockSlot || document.body).appendChild(boton);

        // 🔐 Verificar permisos y ocultar si es invitado
        (async () => {
            if (window.rolesService && !await window.rolesService.canModify()) {
                boton.style.display = 'none';
            }
        })();

        boton.addEventListener('click', async () => {
            // 🔐 Verificar autenticación
            if (!requireLogin('Debes iniciar sesión para agregar mensajes')) {
                return;
            }

            // 🔐 Verificar permisos (solo admin y super_admin)
            if (window.rolesService && !await window.rolesService.canModify()) {
                window.rolesService.showNoPermissionMessage();
                return;
            }

            this.abrirFormulario();
        });
    }

    crearModal() {
        const modal = document.createElement('div');
        modal.className = 'formulario-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'formularioModalTitulo');
        modal.innerHTML = `
            <div class="formulario-overlay"></div>

            <div class="formulario-contenido">
                <button type="button" class="formulario-cerrar" title="Cerrar" aria-label="Cerrar modal">
                    <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>

                <div class="formulario-header">
                    <div class="formulario-header-badge" aria-hidden="true">
                        <i class="fa-solid fa-pen-nib"></i>
                    </div>
                    <h2 class="formulario-titulo" id="formularioModalTitulo">Escribe tu Mensaje</h2>
                    <p class="formulario-subtitulo">
                        Agrega tus propias palabras de amor
                        <i class="fa-solid fa-heart" aria-hidden="true"></i>
                    </p>
                </div>

                <form class="formulario-form" id="formNuevoMensaje">
                    <div class="form-grupo">
                        <label for="categoriaSelect" class="form-label">
                            <span class="label-icono" aria-hidden="true"><i class="fa-solid fa-folder-open"></i></span>
                            Categoría:
                        </label>
                        <select id="categoriaSelect" name="categoria" required class="form-select">
                            <option value="">Elige una categoría...</option>
                            <option value="feliz">😄 Cuando estés feliz</option>
                            <option value="triste">😢 Cuando estés triste</option>
                            <option value="enojada">😤 Cuando estés enojada</option>
                            <option value="amor">❤️ Por qué te amo</option>
                            <option value="nostalgia">🌙 Cuando me extrañes</option>
                            <option value="motivacion">💪 Cuando necesites fuerza</option>
                        </select>
                    </div>

                    <div class="form-grupo">
                        <label for="emojiSelect" class="form-label">
                            <span class="label-icono" aria-hidden="true"><i class="fa-regular fa-face-smile"></i></span>
                            Emoji (opcional):
                        </label>
                        <div class="emoji-selector">
                            <select id="emojiSelect" name="emoji" class="form-select">
                                <option value="">Sin emoji</option>
                                <option value="❤️">❤️ Corazón rojo</option>
                                <option value="💕">💕 Dos corazones</option>
                                <option value="💖">💖 Corazón brillante</option>
                                <option value="💝">💝 Corazón con lazo</option>
                                <option value="💗">💗 Corazón creciendo</option>
                                <option value="💓">💓 Corazón latiendo</option>
                                <option value="💞">💞 Corazones girando</option>
                                <option value="💘">💘 Corazón con flecha</option>
                                <option value="🌹">🌹 Rosa</option>
                                <option value="🌸">🌸 Flor</option>
                                <option value="✨">✨ Chispas</option>
                                <option value="⭐">⭐ Estrella</option>
                                <option value="🌟">🌟 Estrella brillante</option>
                                <option value="🦋">🦋 Mariposa</option>
                                <option value="🌈">🌈 Arcoíris</option>
                            </select>
                            <div class="emoji-preview is-empty" id="emojiPreview" title="Vista previa del emoji" aria-hidden="true">
                                <i class="fa-regular fa-face-smile"></i>
                            </div>
                        </div>
                    </div>

                    <div class="form-grupo">
                        <label for="tagUserSearch" class="form-label">
                            <span class="label-icono" aria-hidden="true"><i class="fa-solid fa-user-tag"></i></span>
                            Etiquetar usuario (opcional):
                        </label>
                        <div class="tag-users-box" id="tagUsersBox">
                            <div class="tag-selected-chips" id="selectedTaggedUsers" style="display:none;"></div>
                            <div class="tag-search-wrap">
                                <i class="fa-solid fa-magnifying-glass tag-search-icon" aria-hidden="true"></i>
                                <input
                                    type="text"
                                    id="tagUserSearch"
                                    class="form-input tag-search-input"
                                    placeholder="Buscar @usuario para notificar..."
                                    autocomplete="off"
                                >
                            </div>
                            <div class="tag-available-list" id="availableTaggedUsers" role="listbox" aria-label="Usuarios disponibles para etiquetar">
                                <span class="tag-users-status">
                                    <i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Cargando usuarios...
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="form-grupo">
                        <label for="textoMensaje" class="form-label">
                            <span class="label-icono" aria-hidden="true"><i class="fa-solid fa-comment-dots"></i></span>
                            Tu mensaje:
                        </label>
                        <textarea
                            id="textoMensaje"
                            name="texto"
                            required
                            class="form-textarea"
                            placeholder="Escribe aquí tu mensaje ..."
                            maxlength="500"
                            rows="5"
                        ></textarea>
                        <div class="caracteres-contador">
                            <span id="caracteresActuales">0</span> / 500 caracteres
                        </div>
                    </div>

                    <div class="form-grupo">
                        <label for="notaMensaje" class="form-label">
                            <span class="label-icono" aria-hidden="true"><i class="fa-regular fa-pen-to-square"></i></span>
                            Nota especial (opcional):
                        </label>
                        <input
                            type="text"
                            id="notaMensaje"
                            name="nota"
                            class="form-input"
                            placeholder="Ej: Para cuando necesites ánimos..."
                            maxlength="100"
                        >
                    </div>

                    <div class="form-grupo">
                        <label for="autorMensaje" class="form-label">
                            <span class="label-icono" aria-hidden="true"><i class="fa-solid fa-user"></i></span>
                            Firma:
                        </label>
                        <input
                            type="text"
                            id="autorMensaje"
                            name="autor"
                            class="form-input"
                            placeholder="Tu nombre..."
                            maxlength="50"
                            value=""
                        >
                    </div>

                    <div class="form-acciones">
                        <button type="button" class="btn-form btn-vista-previa">
                            <i class="fa-regular fa-eye" aria-hidden="true"></i> Vista Previa
                        </button>
                        <button type="submit" class="btn-form btn-guardar">
                            <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Guardar Mensaje
                        </button>
                    </div>
                </form>

                <div class="vista-previa-container" id="vistaPrevia" style="display:none;">
                    <h3 class="vista-previa-titulo">
                        <i class="fa-regular fa-eye" aria-hidden="true"></i> Vista Previa
                    </h3>
                    <div class="mensaje-preview-card">
                        <div class="preview-emoji"></div>
                        <p class="preview-texto"></p>
                        <p class="preview-nota"></p>
                        <p class="preview-autor"></p>
                        <p class="preview-tagged"></p>
                    </div>
                    <button type="button" class="btn-form btn-cerrar-preview">
                        <i class="fa-solid fa-xmark" aria-hidden="true"></i> Cerrar Vista Previa
                    </button>
                </div>

                <div class="mensajes-guardados-section">
                    <h3 class="seccion-titulo-guardados">
                        <i class="fa-solid fa-bookmark" aria-hidden="true"></i>
                        Tus Mensajes Guardados
                        <span class="contador-guardados" id="contadorGuardados">(0)</span>
                    </h3>
                    <div id="listaMensajesGuardados" class="lista-mensajes-guardados">
                        <p class="mensaje-vacio">
                            <i class="fa-regular fa-envelope-open" aria-hidden="true"></i>
                            Aún no has guardado ningún mensaje. ¡Escribe tu primero!
                        </p>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
    }

    bindEventos() {
        // Cerrar modal
        const btnCerrar = document.querySelector('.formulario-cerrar');
        const overlay = document.querySelector('.formulario-overlay');

        btnCerrar.addEventListener('click', () => this.cerrarFormulario());
        overlay.addEventListener('click', () => this.cerrarFormulario());

        // Preview de emoji (respetando "Sin emoji" sin reemplazar por ❤️)
        const emojiSelect = document.getElementById('emojiSelect');
        emojiSelect.addEventListener('change', (e) => {
            this.actualizarEmojiPreview(e.target.value);
        });

        // Filtro rápido de usuarios para etiquetar
        const tagSearch = document.getElementById('tagUserSearch');
        if (tagSearch) {
            tagSearch.addEventListener('input', () => this.renderEtiquetadosUI());
        }

        // Contador de caracteres
        const textoMensaje = document.getElementById('textoMensaje');
        const caracteresActuales = document.getElementById('caracteresActuales');

        textoMensaje.addEventListener('input', (e) => {
            caracteresActuales.textContent = e.target.value.length;

            if (e.target.value.length > 450) {
                caracteresActuales.classList.add('cerca-limite');
            } else {
                caracteresActuales.classList.remove('cerca-limite');
            }
        });

        // Vista previa
        const btnVistaPrevia = document.querySelector('.btn-vista-previa');
        btnVistaPrevia.addEventListener('click', () => this.mostrarVistaPrevia());

        const btnCerrarPreview = document.querySelector('.btn-cerrar-preview');
        btnCerrarPreview.addEventListener('click', () => this.ocultarVistaPrevia());

        // Submit del formulario
        const form = document.getElementById('formNuevoMensaje');
        form.addEventListener('submit', (e) => this.guardarMensaje(e));

        // ESC para cerrar
        document.addEventListener('keydown', (e) => {
            const modal = document.querySelector('.formulario-modal');
            if (e.key === 'Escape' && modal && modal.classList.contains('active')) {
                this.cerrarFormulario();
            }
        });
    }

    actualizarEmojiPreview(valor) {
        const emojiPreview = document.getElementById('emojiPreview');
        if (!emojiPreview) return;

        const emoji = typeof valor === 'string' ? valor.trim() : '';
        if (emoji) {
            emojiPreview.classList.remove('is-empty');
            emojiPreview.textContent = emoji;
            emojiPreview.title = `Emoji seleccionado: ${emoji}`;
        } else {
            emojiPreview.classList.add('is-empty');
            emojiPreview.innerHTML = '<i class="fa-regular fa-face-smile" aria-hidden="true"></i>';
            emojiPreview.title = 'Sin emoji seleccionado';
        }
    }

    async cargarUsuariosParaEtiquetar() {
        const listEl = document.getElementById('availableTaggedUsers');
        if (!listEl) return;

        if (!window.supabaseClient) {
            listEl.innerHTML = '<span class="tag-users-status"><i class="fa-solid fa-wifi" aria-hidden="true"></i> Disponible solo con conexión</span>';
            return;
        }

        try {
            const currentUser = window.authService?.getCurrentUser?.()
                || (await window.supabaseClient.auth.getSession()).data?.session?.user
                || null;

            let query = window.supabaseClient
                .from('user_profiles')
                .select('user_id, username')
                .order('username', { ascending: true });

            if (currentUser?.id) {
                query = query.neq('user_id', currentUser.id);
            }

            const { data, error } = await query;
            if (error) throw error;

            this.availableUsers = (data || []).filter(u => u.user_id && u.username);
            this.usersLoaded = true;
            this.renderEtiquetadosUI();
        } catch (err) {
            console.error('Error cargando usuarios para etiquetar:', err);
            listEl.innerHTML = '<span class="tag-users-status"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> No se pudieron cargar los usuarios</span>';
        }
    }

    renderEtiquetadosUI() {
        const selectedEl = document.getElementById('selectedTaggedUsers');
        const availableEl = document.getElementById('availableTaggedUsers');
        const searchInput = document.getElementById('tagUserSearch');
        if (!selectedEl || !availableEl) return;

        const filtro = (searchInput?.value || '').trim().toLowerCase().replace(/^@+/, '');

        // Chips seleccionados
        const selectedUsers = this.availableUsers.filter(u => this.selectedTaggedIds.has(u.user_id));
        if (selectedUsers.length > 0) {
            selectedEl.style.display = 'flex';
            selectedEl.innerHTML = selectedUsers.map(u => `
                <button type="button" class="tag-chip tag-chip--selected" data-user-id="${escapeHtml(u.user_id)}" title="Quitar etiqueta a @${escapeHtml(u.username)}">
                    <i class="fa-solid fa-at" aria-hidden="true"></i>
                    <span>${escapeHtml(u.username)}</span>
                    <i class="fa-solid fa-xmark tag-chip-remove" aria-hidden="true"></i>
                </button>
            `).join('');

            selectedEl.querySelectorAll('.tag-chip--selected').forEach(btn => {
                btn.addEventListener('click', () => {
                    this.selectedTaggedIds.delete(btn.dataset.userId);
                    this.renderEtiquetadosUI();
                });
            });
        } else {
            selectedEl.style.display = 'none';
            selectedEl.innerHTML = '';
        }

        // Lista de usuarios disponibles filtrados
        const filtrados = this.availableUsers.filter(u =>
            !filtro || u.username.toLowerCase().includes(filtro)
        );

        if (this.availableUsers.length === 0) {
            availableEl.innerHTML = '<span class="tag-users-status"><i class="fa-regular fa-user" aria-hidden="true"></i> No hay otros usuarios disponibles</span>';
            return;
        }

        if (filtrados.length === 0) {
            availableEl.innerHTML = '<span class="tag-users-status"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Sin coincidencias</span>';
            return;
        }

        availableEl.innerHTML = filtrados.map(u => {
            const isSelected = this.selectedTaggedIds.has(u.user_id);
            return `
                <button
                    type="button"
                    class="tag-chip ${isSelected ? 'is-active' : ''}"
                    data-user-id="${escapeHtml(u.user_id)}"
                    role="option"
                    aria-selected="${isSelected ? 'true' : 'false'}"
                >
                    <i class="fa-solid ${isSelected ? 'fa-circle-check' : 'fa-user-plus'}" aria-hidden="true"></i>
                    <span>@${escapeHtml(u.username)}</span>
                </button>
            `;
        }).join('');

        availableEl.querySelectorAll('.tag-chip').forEach(btn => {
            btn.addEventListener('click', () => {
                const uid = btn.dataset.userId;
                if (this.selectedTaggedIds.has(uid)) {
                    this.selectedTaggedIds.delete(uid);
                } else {
                    this.selectedTaggedIds.add(uid);
                }
                this.renderEtiquetadosUI();
            });
        });
    }

    abrirFormulario() {
        const modal = document.querySelector('.formulario-modal');
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';

        if (!this.usersLoaded) {
            this.cargarUsuariosParaEtiquetar();
        } else {
            this.renderEtiquetadosUI();
        }

        setTimeout(() => {
            document.getElementById('categoriaSelect')?.focus();
        }, 250);
    }

    cerrarFormulario() {
        const modal = document.querySelector('.formulario-modal');
        modal.classList.remove('active');
        document.body.style.overflow = '';

        this.ocultarVistaPrevia();
    }

    mostrarVistaPrevia() {
        const categoria = document.getElementById('categoriaSelect').value;
        const emoji = document.getElementById('emojiSelect').value.trim();
        const texto = document.getElementById('textoMensaje').value;
        const nota = document.getElementById('notaMensaje').value.trim();
        const autor = document.getElementById('autorMensaje').value.trim();

        if (!categoria || !texto.trim()) {
            this.mostrarNotificacion('Por favor completa al menos la categoría y el mensaje', 'warning');
            return;
        }

        const previewEmoji = document.querySelector('.preview-emoji');
        if (emoji) {
            previewEmoji.style.display = 'inline-flex';
            previewEmoji.textContent = emoji;
        } else {
            previewEmoji.style.display = 'none';
            previewEmoji.textContent = '';
        }

        document.querySelector('.preview-texto').textContent = texto;

        const previewNota = document.querySelector('.preview-nota');
        if (nota) {
            previewNota.style.display = 'flex';
            previewNota.innerHTML = `<i class="fa-regular fa-pen-to-square" aria-hidden="true"></i> <span>${escapeHtml(nota)}</span>`;
        } else {
            previewNota.style.display = 'none';
            previewNota.innerHTML = '';
        }

        document.querySelector('.preview-autor').textContent = autor ? `— ${autor}` : '';

        const previewTagged = document.querySelector('.preview-tagged');
        if (previewTagged) {
            const taggedNames = this.availableUsers
                .filter(u => this.selectedTaggedIds.has(u.user_id))
                .map(u => `@${u.username}`);
            if (taggedNames.length > 0) {
                previewTagged.style.display = 'flex';
                previewTagged.innerHTML = `<i class="fa-solid fa-user-tag" aria-hidden="true"></i> <span>${escapeHtml(taggedNames.join(', '))}</span>`;
            } else {
                previewTagged.style.display = 'none';
                previewTagged.innerHTML = '';
            }
        }

        const vistaPrevia = document.getElementById('vistaPrevia');
        vistaPrevia.style.display = 'block';
        vistaPrevia.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    ocultarVistaPrevia() {
        const vistaPrevia = document.getElementById('vistaPrevia');
        if (vistaPrevia) vistaPrevia.style.display = 'none';
    }

    limpiarFormulario() {
        const form = document.getElementById('formNuevoMensaje');
        if (form) form.reset();
        const chars = document.getElementById('caracteresActuales');
        if (chars) {
            chars.textContent = '0';
            chars.classList.remove('cerca-limite');
        }
        const searchInput = document.getElementById('tagUserSearch');
        if (searchInput) searchInput.value = '';
        this.selectedTaggedIds.clear();
        this.actualizarEmojiPreview('');
        this.renderEtiquetadosUI();
        this.ocultarVistaPrevia();
    }

    async notificarUsuariosEtiquetados(recipientIds, { mensajeId, autor, categoria, texto }) {
        if (!recipientIds || recipientIds.length === 0 || !window.supabaseClient) {
            return { sent: 0, failed: 0 };
        }

        const currentUser = window.authService?.getCurrentUser?.();
        if (!currentUser?.id) return { sent: 0, failed: recipientIds.length };

        const extracto = texto.length > 70 ? `${texto.slice(0, 67)}...` : texto;
        const rows = recipientIds.map(recipientId => ({
            recipient_id: recipientId,
            sender_id: currentUser.id,
            tipo: 'mensaje_etiqueta',
            payload: {
                origen: 'mensajes',
                mensaje_id: mensajeId,
                autor: autor,
                categoria: categoria,
                extracto: extracto
            }
        }));

        let sent = 0;
        let failed = 0;

        try {
            const { error } = await window.supabaseClient
                .from('notificaciones')
                .insert(rows);

            if (error) {
                console.warn('No se pudo insertar notificación de etiqueta en Supabase:', error);
                failed = recipientIds.length;
            } else {
                sent = recipientIds.length;
            }
        } catch (err) {
            console.warn('Error enviando notificación interna:', err);
            failed = recipientIds.length;
        }

        // Enviar también Web Push si pushService está disponible (no bloqueante)
        if (window.pushService && typeof window.pushService.sendPushNotification === 'function') {
            const pushUrl = window.location.pathname.includes('/views/')
                ? `./mis-mensajes.html?mensaje=${encodeURIComponent(mensajeId)}`
                : `./views/mis-mensajes.html?mensaje=${encodeURIComponent(mensajeId)}`;

            await Promise.allSettled(
                recipientIds.map(recipientId =>
                    window.pushService.sendPushNotification(recipientId, {
                        title: `${autor} te etiquetó en un mensaje`,
                        body: extracto,
                        url: pushUrl,
                        tag: `ourcorner-mensaje-${mensajeId}`
                    })
                )
            );
        }

        return { sent, failed };
    }

    async guardarMensaje(e) {
        e.preventDefault();

        // 🔐 Verificar autenticación
        if (!window.authService || !window.authService.isAuthenticated()) {
            this.mostrarNotificacion('Debes iniciar sesión para publicar mensajes', 'error');
            setTimeout(() => {
                window.location.href = '/OurCorner/views/login.html?return=' + encodeURIComponent(window.location.pathname);
            }, 2000);
            return;
        }

        // 🔐 Verificar permisos (solo admin y super_admin)
        if (window.rolesService && !await window.rolesService.canModify()) {
            window.rolesService.showNoPermissionMessage();
            return;
        }

        const categoria = document.getElementById('categoriaSelect').value;
        // Respetar "" cuando se elige "Sin emoji"
        const emoji = (document.getElementById('emojiSelect').value || '').trim();
        const texto = document.getElementById('textoMensaje').value.trim();
        const nota = document.getElementById('notaMensaje').value.trim();
        const autor = document.getElementById('autorMensaje').value.trim() || 'Rocío';
        const taggedIds = Array.from(this.selectedTaggedIds);

        if (!categoria || !texto) {
            this.mostrarNotificacion('Por favor completa los campos requeridos', 'error');
            return;
        }

        // Crear objeto mensaje (sin alterar columnas ni estructura en Supabase)
        const currentUser = window.authService.getCurrentUser();
        const mensaje = {
            categoria: categoria,
            emoji: emoji,
            texto: texto,
            nota: nota,
            autor: autor,
            user_id: currentUser.id
        };

        const btnGuardar = document.querySelector('.btn-guardar');
        const textoOriginalBtn = btnGuardar ? btnGuardar.innerHTML : null;
        if (btnGuardar) {
            btnGuardar.disabled = true;
            btnGuardar.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Guardando...';
        }

        try {
            if (!window.supabaseClient) {
                console.error('❌ Supabase no está inicializado');
                this.mostrarNotificacion('Error: Supabase no inicializado', 'error');
                return;
            }

            const { data, error } = await window.supabaseClient
                .from('mensajes')
                .insert([mensaje])
                .select();

            if (error) throw error;

            const savedRow = Array.isArray(data) && data[0] ? data[0] : null;
            appLog('✅ Mensaje guardado en Supabase:', data);

            // Enviar notificaciones si se etiquetaron usuarios
            let notifWarn = false;
            if (taggedIds.length > 0 && savedRow?.id) {
                const { failed } = await this.notificarUsuariosEtiquetados(taggedIds, {
                    mensajeId: savedRow.id,
                    autor,
                    categoria,
                    texto
                });
                if (failed > 0) notifWarn = true;
            }

            if (notifWarn) {
                this.mostrarNotificacion('Mensaje guardado, pero la notificación falló por permisos RLS', 'warning');
            } else if (taggedIds.length > 0) {
                this.mostrarNotificacion('Mensaje guardado y notificación enviada', 'success');
            } else {
                this.mostrarNotificacion('¡Mensaje guardado con éxito!', 'success');
            }

            this.limpiarFormulario();
            await this.cargarMensajesGuardados();

            if (typeof window.cargarMensajes === 'function') {
                await window.cargarMensajes(true);
            }
            window.dispatchEvent(new CustomEvent('mensaje-guardado', { detail: savedRow || mensaje }));

            this.crearExplosionExito();

        } catch (err) {
            console.error('❌ Error al guardar mensaje en servidor:', err);

            if (window.offlineDB) {
                try {
                    mensaje.id = mensaje.id || ('msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9));
                    mensaje.creado_en = mensaje.creado_en || new Date().toISOString();
                    await window.offlineDB.registrarOperacionPendiente('INSERT_MENSAJE', 'mensajes', mensaje);
                    await window.offlineDB.cachearMensajes([mensaje]);

                    this.mostrarNotificacion('Guardado sin conexión. Se sincronizará al volver internet', 'info');
                    this.limpiarFormulario();
                    await this.cargarMensajesGuardados();
                    return;
                } catch (offlineErr) {
                    console.error('Error al guardar en cola offline:', offlineErr);
                }
            }

            this.mostrarNotificacion(`Error al guardar mensaje: ${err.message}`, 'error');
        } finally {
            if (btnGuardar) {
                btnGuardar.disabled = false;
                btnGuardar.innerHTML = textoOriginalBtn;
            }
        }
    }

    async cargarMensajesGuardados() {
        const lista = document.getElementById('listaMensajesGuardados');
        const contador = document.getElementById('contadorGuardados');
        if (!lista || !contador) return;

        const canModify = window.rolesService ? await window.rolesService.canModify() : false;

        try {
            if (!window.supabaseClient) {
                console.error('❌ Supabase no está inicializado');
                lista.innerHTML = '<p class="mensaje-vacio"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Error de conexión con Supabase</p>';
                contador.textContent = '(0)';
                return;
            }

            const { data: mensajesGuardados, error } = await window.supabaseClient
                .from('mensajes')
                .select('*')
                .order('creado_en', { ascending: false });

            if (error) throw error;

            appLog('✅ Mensajes cargados desde Supabase:', mensajesGuardados.length);
            contador.textContent = `(${mensajesGuardados.length})`;

            if (mensajesGuardados.length === 0) {
                lista.innerHTML = '<p class="mensaje-vacio"><i class="fa-regular fa-envelope-open" aria-hidden="true"></i> Aún no has guardado ningún mensaje. ¡Escribe tu primero!</p>';
                return;
            }

            lista.innerHTML = mensajesGuardados.map(mensaje => {
                const fecha = new Date(mensaje.creado_en).toLocaleDateString('es-ES', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                });
                const emojiGuardado = typeof mensaje.emoji === 'string' ? mensaje.emoji.trim() : '';
                const emojiHtml = emojiGuardado
                    ? `<span class="mensaje-emoji" aria-hidden="true">${escapeHtml(emojiGuardado)}</span>`
                    : '';

                return `
                    <div class="mensaje-guardado-card" data-id="${mensaje.id}">
                        <div class="mensaje-guardado-header">
                            ${emojiHtml}
                            <span class="mensaje-categoria-badge">${this.getCategoriaTexto(mensaje.categoria)}</span>
                            ${canModify ? `<button type="button" class="btn-eliminar-mensaje" data-id="${mensaje.id}" title="Eliminar" aria-label="Eliminar mensaje"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></button>` : ''}
                        </div>
                        <p class="mensaje-guardado-texto">${escapeHtml(mensaje.texto)}</p>
                        ${mensaje.nota ? `<p class="mensaje-guardado-nota"><i class="fa-regular fa-pen-to-square" aria-hidden="true"></i> ${escapeHtml(mensaje.nota)}</p>` : ''}
                        <div class="mensaje-guardado-footer">
                            <span class="mensaje-autor">— ${escapeHtml(mensaje.autor || 'Anónimo')}</span>
                            <span class="mensaje-fecha"><i class="fa-regular fa-calendar" aria-hidden="true"></i> ${fecha}</span>
                        </div>
                    </div>
                `;
            }).join('');

            lista.querySelectorAll('.btn-eliminar-mensaje').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.currentTarget.dataset.id;
                    this.eliminarMensaje(id);
                });
            });

        } catch (err) {
            console.error('❌ Error al cargar mensajes:', err);
            lista.innerHTML = `<p class="mensaje-vacio"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Error al cargar mensajes: ${escapeHtml(err.message)}</p>`;
            contador.textContent = '(0)';
        }
    }

    getCategoriaTexto(categoria) {
        const categorias = {
            'feliz': 'Cuando estés feliz',
            'triste': 'Cuando estés triste',
            'enojada': 'Cuando estés enojada',
            'amor': 'Por qué te amo',
            'nostalgia': 'Cuando me extrañes',
            'motivacion': 'Cuando necesites fuerza'
        };
        return categorias[categoria] || escapeHtml(categoria);
    }

    async eliminarMensaje(id) {
        if (!requireLogin('Debes iniciar sesión para eliminar mensajes')) {
            return;
        }

        if (window.rolesService && !await window.rolesService.canModify()) {
            window.rolesService.showNoPermissionMessage();
            return;
        }

        if (!confirm('¿Estás segura de que quieres eliminar este mensaje?')) {
            return;
        }

        try {
            if (!window.supabaseClient) {
                console.error('❌ Supabase no está inicializado');
                this.mostrarNotificacion('Error: Supabase no inicializado', 'error');
                return;
            }

            const { error } = await window.supabaseClient
                .from('mensajes')
                .delete()
                .eq('id', id);

            if (error) throw error;

            appLog('✅ Mensaje eliminado de Supabase');

            this.mostrarNotificacion('Mensaje eliminado', 'info');
            await this.cargarMensajesGuardados();

            if (typeof window.cargarMensajes === 'function') {
                await window.cargarMensajes(false);
            }

        } catch (err) {
            console.error('❌ Error al eliminar mensaje:', err);
            this.mostrarNotificacion(`Error al eliminar: ${err.message}`, 'error');
        }
    }

    mostrarNotificacion(mensaje, tipo = 'info') {
        const anterior = document.querySelector('.notificacion-toast');
        if (anterior) anterior.remove();

        const notificacion = document.createElement('div');
        notificacion.className = `notificacion-toast notificacion-${tipo}`;
        notificacion.setAttribute('role', 'status');
        notificacion.setAttribute('aria-live', 'polite');

        const iconos = {
            'success': '<i class="fa-solid fa-circle-check" aria-hidden="true"></i>',
            'error': '<i class="fa-solid fa-circle-xmark" aria-hidden="true"></i>',
            'warning': '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>',
            'info': '<i class="fa-solid fa-circle-info" aria-hidden="true"></i>'
        };

        notificacion.innerHTML = `
            <span class="notificacion-icono">${iconos[tipo] || iconos.info}</span>
            <span class="notificacion-texto">${escapeHtml(mensaje)}</span>
        `;

        document.body.appendChild(notificacion);

        setTimeout(() => notificacion.classList.add('show'), 100);

        setTimeout(() => {
            notificacion.classList.remove('show');
            setTimeout(() => notificacion.remove(), 300);
        }, 3200);
    }

    crearExplosionExito() {
        const numCorazones = 15;
        const contenedor = document.body;

        for (let i = 0; i < numCorazones; i++) {
            const corazon = document.createElement('div');
            corazon.className = 'corazon-explosion';
            corazon.textContent = ['❤️', '💕', '💖', '💝'][Math.floor(Math.random() * 4)];

            const angulo = (360 / numCorazones) * i;
            const radio = 150;

            corazon.style.left = '50%';
            corazon.style.top = '50%';
            corazon.style.setProperty('--angulo', `${angulo}deg`);
            corazon.style.setProperty('--distancia', `${radio}px`);
            corazon.style.animationDelay = `${i * 0.05}s`;

            contenedor.appendChild(corazon);

            setTimeout(() => corazon.remove(), 2000);
        }
    }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    new FormularioMensajes();
});
