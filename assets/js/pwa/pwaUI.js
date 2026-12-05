/**
 * PWA UI CONTROLLER - OurCorner
 * Interfaz de usuario discreta y elegante para instalación y notificaciones Web Push.
 * Usa exclusivamente iconos vectoriales SVG, instalación nativa directa,
 * banner amigable (soft prompt) para notificaciones y guía visual si están bloqueadas.
 */

(function () {
    'use strict';

    const STORAGE_KEYS = {
        DISMISSED_UNTIL: 'ourcorner_pwa_dismissed_until',
        IS_INSTALLED: 'ourcorner_pwa_installed',
        PUSH_DISMISSED_UNTIL: 'ourcorner_push_prompt_dismissed_until'
    };
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

    const ICONS = {
        download: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:6px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
        bell: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:6px;"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
        bellBanner: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
        bellOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:6px;"><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="M18.63 13A17.89 17.89 0 0 1 18 8"/><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="M18 8a6 6 0 0 0-9.33-5"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
        check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;"><polyline points="20 6 9 17 4 12"/></svg>',
        lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
    };

    class PWAUI {
        constructor() {
            this.installContainer = null;
            this.pushBanner = null;
            this.pushGuideModal = null;
            this.init();
        }

        init() {
            this.injectStyles();
            this.createInstallButton();
            this.setupEventListeners();
            this.setupPushNotificationUI();
            this.setupPushSoftPrompt();
        }

        isDismissed(key = STORAGE_KEYS.DISMISSED_UNTIL) {
            const dismissedUntil = localStorage.getItem(key);
            if (!dismissedUntil) return false;

            const until = parseInt(dismissedUntil, 10);
            if (isNaN(until)) {
                localStorage.removeItem(key);
                return false;
            }

            if (Date.now() < until) {
                return true;
            }

            localStorage.removeItem(key);
            return false;
        }

        dismiss(days = 7) {
            const expireTime = Date.now() + (days * 24 * 60 * 60 * 1000);
            localStorage.setItem(STORAGE_KEYS.DISMISSED_UNTIL, expireTime.toString());

            if (this.installContainer) {
                this.installContainer.style.opacity = '0';
                this.installContainer.style.transform = 'translateX(-50%) translateY(12px) scale(0.95)';
                setTimeout(() => {
                    this.installContainer.style.display = 'none';
                }, 250);
            }

            if (window.syncService) {
                window.syncService.showToast('Recordatorio de instalación pospuesto por 7 días', 'info');
            }
        }

        dismissPushBanner(days = 7) {
            const expireTime = Date.now() + (days * 24 * 60 * 60 * 1000);
            localStorage.setItem(STORAGE_KEYS.PUSH_DISMISSED_UNTIL, expireTime.toString());

            if (this.pushBanner) {
                this.pushBanner.classList.remove('is-visible');
                setTimeout(() => {
                    if (this.pushBanner && !this.pushBanner.classList.contains('is-visible')) {
                        this.pushBanner.remove();
                        this.pushBanner = null;
                    }
                }, 220);
            }
        }

        injectStyles() {
            const styleId = 'pwa-ui-styles';
            if (document.getElementById(styleId)) return;

            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                /* Contenedor flotante centrado de instalación con opción de cerrar */
                .pwa-install-container {
                    position: fixed;
                    bottom: 24px;
                    left: 50%;
                    transform: translateX(-50%);
                    z-index: 99999;
                    background: linear-gradient(135deg, #ec6090, #bf376d);
                    border-radius: 99px;
                    box-shadow: 0 10px 30px rgba(191, 55, 109, 0.4);
                    display: inline-flex;
                    align-items: center;
                    padding: 4px 6px 4px 18px;
                    backdrop-filter: blur(8px);
                    transition: transform 0.25s ease, box-shadow 0.25s ease, opacity 0.25s ease;
                    -webkit-tap-highlight-color: transparent;
                }

                .pwa-install-container:hover {
                    box-shadow: 0 14px 34px rgba(191, 55, 109, 0.5);
                }

                .pwa-install-action {
                    background: transparent;
                    border: none;
                    color: #ffffff;
                    font-family: 'Plus Jakarta Sans', sans-serif;
                    font-size: 0.90rem;
                    font-weight: 700;
                    letter-spacing: 0.02em;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 8px 10px 8px 0;
                    transition: opacity 0.2s ease, transform 0.2s ease;
                }

                .pwa-install-action:hover { opacity: 0.95; transform: scale(1.02); }
                .pwa-install-action:active { transform: scale(0.98); }

                .pwa-install-divider {
                    width: 1px;
                    height: 18px;
                    background: rgba(255, 255, 255, 0.35);
                    margin: 0 4px;
                }

                .pwa-install-close {
                    background: transparent;
                    border: none;
                    color: rgba(255, 255, 255, 0.85);
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    padding: 0;
                    transition: background-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
                }

                .pwa-install-close:hover {
                    background-color: rgba(255, 255, 255, 0.25);
                    color: #ffffff;
                    transform: scale(1.1);
                }

                /* Banner amigable (Soft Prompt) de notificaciones Push */
                .pwa-push-banner {
                    position: fixed;
                    bottom: 92px;
                    left: 50%;
                    transform: translateX(-50%) translateY(16px);
                    width: min(410px, calc(100vw - 24px));
                    z-index: 99998;
                    background: rgba(255, 255, 255, 0.96);
                    border: 1.5px solid rgba(214, 59, 155, 0.28);
                    border-radius: 20px;
                    box-shadow: 0 14px 36px rgba(80, 17, 62, 0.18);
                    backdrop-filter: blur(12px);
                    -webkit-backdrop-filter: blur(12px);
                    padding: 14px;
                    display: flex;
                    flex-direction: column;
                    gap: 11px;
                    opacity: 0;
                    pointer-events: none;
                    font-family: 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
                    transition: opacity 0.22s ease, transform 0.22s ease;
                }

                .pwa-push-banner.has-install-above {
                    bottom: 84px;
                }

                .pwa-push-banner.is-visible {
                    opacity: 1;
                    pointer-events: auto;
                    transform: translateX(-50%) translateY(0);
                }

                body.tema-oscuro .pwa-push-banner {
                    background: rgba(44, 14, 38, 0.96);
                    border-color: rgba(241, 139, 203, 0.34);
                    box-shadow: 0 16px 38px rgba(0, 0, 0, 0.48);
                }

                .pwa-push-banner-top {
                    display: flex;
                    align-items: flex-start;
                    gap: 11px;
                }

                .pwa-push-banner-icon {
                    width: 40px;
                    height: 40px;
                    border-radius: 50%;
                    flex-shrink: 0;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    background: linear-gradient(135deg, rgba(244, 63, 122, 0.14), rgba(214, 59, 155, 0.14));
                    border: 1px solid rgba(214, 59, 155, 0.24);
                    color: #D63B9B;
                }

                body.tema-oscuro .pwa-push-banner-icon {
                    color: #F18BCB;
                    border-color: rgba(241, 139, 203, 0.32);
                }

                .pwa-push-banner-copy {
                    flex: 1;
                    min-width: 0;
                }

                .pwa-push-banner-title {
                    font-size: 0.92rem;
                    font-weight: 700;
                    color: #50113E;
                    margin: 0 0 3px;
                    line-height: 1.25;
                }

                body.tema-oscuro .pwa-push-banner-title {
                    color: #FBE0F1;
                }

                .pwa-push-banner-desc {
                    font-size: 0.8rem;
                    color: #6E3D62;
                    margin: 0;
                    line-height: 1.4;
                }

                body.tema-oscuro .pwa-push-banner-desc {
                    color: #DFBBD3;
                }

                .pwa-push-banner-close {
                    background: transparent;
                    border: none;
                    color: #8D5C80;
                    width: 28px;
                    height: 28px;
                    border-radius: 50%;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                    transition: background-color 0.2s ease, color 0.2s ease;
                }

                .pwa-push-banner-close:hover {
                    background: rgba(214, 59, 155, 0.12);
                    color: #D63B9B;
                }

                .pwa-push-banner-actions {
                    display: flex;
                    align-items: center;
                    justify-content: flex-end;
                    gap: 8px;
                }

                .pwa-push-btn-later {
                    background: rgba(214, 59, 155, 0.10);
                    color: #8D1E68;
                    border: 1px solid rgba(214, 59, 155, 0.22);
                    border-radius: 999px;
                    padding: 8px 14px;
                    font-size: 0.8rem;
                    font-weight: 700;
                    cursor: pointer;
                    font-family: inherit;
                }

                body.tema-oscuro .pwa-push-btn-later {
                    color: #F18BCB;
                    border-color: rgba(241, 139, 203, 0.28);
                }

                .pwa-push-btn-enable {
                    background: linear-gradient(135deg, #F43F7A 0%, #D63B9B 100%);
                    color: #ffffff;
                    border: none;
                    border-radius: 999px;
                    padding: 8px 16px;
                    font-size: 0.82rem;
                    font-weight: 700;
                    cursor: pointer;
                    font-family: inherit;
                    display: inline-flex;
                    align-items: center;
                    box-shadow: 0 6px 16px rgba(214, 59, 155, 0.30);
                }

                .pwa-push-btn-enable:disabled {
                    opacity: 0.7;
                    cursor: wait;
                }

                /* Modal guía cuando las notificaciones están bloqueadas */
                .pwa-push-guide-overlay {
                    position: fixed;
                    inset: 0;
                    z-index: 100005;
                    background: rgba(33, 9, 29, 0.65);
                    backdrop-filter: blur(5px);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 16px;
                    font-family: 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
                }

                .pwa-push-guide-card {
                    width: min(400px, 100%);
                    background: linear-gradient(165deg, #ffffff 0%, #fdf1f9 100%);
                    border: 1.5px solid rgba(214, 59, 155, 0.25);
                    border-radius: 22px;
                    padding: 22px 18px 18px;
                    box-shadow: 0 20px 50px rgba(80, 17, 62, 0.32);
                    color: #21091D;
                }

                body.tema-oscuro .pwa-push-guide-card {
                    background: linear-gradient(165deg, #2d0e27 0%, #1c0919 100%);
                    border-color: rgba(241, 139, 203, 0.3);
                    color: #FBE0F1;
                }

                .pwa-push-guide-head {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    margin-bottom: 10px;
                }

                .pwa-push-guide-icon {
                    width: 40px;
                    height: 40px;
                    border-radius: 50%;
                    background: rgba(214, 59, 155, 0.14);
                    color: #D63B9B;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                }

                body.tema-oscuro .pwa-push-guide-icon {
                    color: #F18BCB;
                }

                .pwa-push-guide-title {
                    margin: 0;
                    font-size: 1rem;
                    font-weight: 700;
                    color: #50113E;
                }

                body.tema-oscuro .pwa-push-guide-title {
                    color: #F18BCB;
                }

                .pwa-push-guide-steps {
                    margin: 10px 0 12px;
                    padding-left: 18px;
                    font-size: 0.84rem;
                    line-height: 1.5;
                    color: #5D2950;
                }

                body.tema-oscuro .pwa-push-guide-steps {
                    color: #E7C3DB;
                }

                .pwa-push-guide-steps li {
                    margin-bottom: 5px;
                }

                .pwa-push-guide-note {
                    margin: 0 0 14px;
                    padding: 8px 10px;
                    border-radius: 12px;
                    background: rgba(214, 59, 155, 0.09);
                    font-size: 0.78rem;
                    line-height: 1.45;
                    color: #6E3D62;
                }

                body.tema-oscuro .pwa-push-guide-note {
                    color: #DFBBD3;
                }

                .pwa-push-guide-btn {
                    width: 100%;
                    border: none;
                    border-radius: 999px;
                    padding: 10px 16px;
                    background: linear-gradient(135deg, #F43F7A 0%, #D63B9B 100%);
                    color: #ffffff;
                    font-size: 0.88rem;
                    font-weight: 700;
                    cursor: pointer;
                    font-family: inherit;
                }

                @media (prefers-reduced-motion: reduce) {
                    .pwa-install-container,
                    .pwa-push-banner {
                        transition: none !important;
                    }
                }
            `;
            document.head.appendChild(style);
        }

        createInstallButton() {
            if (document.getElementById('pwaInstallContainer')) return;

            const container = document.createElement('div');
            container.id = 'pwaInstallContainer';
            container.className = 'pwa-install-container';
            container.innerHTML = `
                <button id="pwaInstallAction" class="pwa-install-action" aria-label="Instalar OurCorner">
                    ${ICONS.download}
                    <span>Instalar OurCorner</span>
                </button>
                <div class="pwa-install-divider"></div>
                <button id="pwaInstallClose" class="pwa-install-close" aria-label="Cerrar aviso de instalación por 7 días" title="No instalar ahora (recordar en 7 días)">
                    ${ICONS.close}
                </button>
            `;

            const actionBtn = container.querySelector('#pwaInstallAction');
            const closeBtn = container.querySelector('#pwaInstallClose');

            actionBtn.addEventListener('click', async () => {
                if (window.pwaManager && window.pwaManager.deferredPrompt) {
                    const result = await window.pwaManager.promptInstall();
                    if (result && result.success) {
                        localStorage.setItem(STORAGE_KEYS.IS_INSTALLED, 'true');
                        localStorage.removeItem(STORAGE_KEYS.DISMISSED_UNTIL);
                        container.style.display = 'none';
                    }
                    return;
                }

                if (window.syncService) {
                    window.syncService.showToast(
                        'Para instalar con un clic, abre OurCorner en una pestaña normal (no de incógnito).',
                        'info'
                    );
                }
            });

            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.dismiss(7);
            });

            document.body.appendChild(container);
            this.installContainer = container;
            this.updateVisibility();
        }

        updateVisibility() {
            if (!this.installContainer) return;

            const isInstalled = (window.pwaManager && window.pwaManager.isInstalled) ||
                localStorage.getItem(STORAGE_KEYS.IS_INSTALLED) === 'true';

            if (isInstalled || this.isDismissed(STORAGE_KEYS.DISMISSED_UNTIL)) {
                this.installContainer.style.display = 'none';
            } else {
                this.installContainer.style.display = 'inline-flex';
                this.installContainer.style.opacity = '1';
                this.installContainer.style.transform = 'translateX(-50%) translateY(0) scale(1)';
            }
        }

        setupEventListeners() {
            window.addEventListener('pwa-installable', () => {
                localStorage.removeItem(STORAGE_KEYS.IS_INSTALLED);
                this.updateVisibility();
            });

            window.addEventListener('pwa-installed', () => {
                localStorage.setItem(STORAGE_KEYS.IS_INSTALLED, 'true');
                localStorage.removeItem(STORAGE_KEYS.DISMISSED_UNTIL);
                if (this.installContainer) {
                    this.installContainer.style.display = 'none';
                }
            });

            const syncPushButtons = () => {
                this.updatePushToggleButton(document.getElementById('pwaPushToggleBtn'));
                this.updateDropdownPushButton(document.getElementById('dropdownPushItem'));
            };

            window.addEventListener('pwa-push-subscribed', () => {
                localStorage.removeItem(STORAGE_KEYS.PUSH_DISMISSED_UNTIL);
                if (this.pushBanner) {
                    this.pushBanner.remove();
                    this.pushBanner = null;
                }
                syncPushButtons();
            });

            window.addEventListener('pwa-push-unsubscribed', syncPushButtons);
        }

        showBlockedPermissionGuide() {
            if (document.getElementById('pwaPushGuideModal')) return;

            const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
            const overlay = document.createElement('div');
            overlay.id = 'pwaPushGuideModal';
            overlay.className = 'pwa-push-guide-overlay';
            overlay.setAttribute('role', 'dialog');
            overlay.setAttribute('aria-modal', 'true');
            overlay.setAttribute('aria-labelledby', 'pwaPushGuideTitle');

            const stepsHtml = isIOS
                ? `
                    <li>Asegúrate de haber añadido <strong>OurCorner</strong> a tu pantalla de inicio (Compartir → Añadir a pantalla de inicio).</li>
                    <li>Abre <strong>Ajustes</strong> de tu iPhone/iPad → <strong>Notificaciones</strong> → <strong>OurCorner</strong>.</li>
                    <li>Activa <strong>Permitir notificaciones</strong> y vuelve a pulsar <em>Activar avisos</em>.</li>
                `
                : `
                    <li>Toca el <strong>icono de candado o ajustes</strong> a la izquierda de la dirección web (URL).</li>
                    <li>Entra en <strong>Permisos</strong> (o <em>Configuración del sitio</em>).</li>
                    <li>Cambia <strong>Notificaciones</strong> de <em>Bloquear</em> a <strong>Permitir</strong> y recarga la página.</li>
                `;

            overlay.innerHTML = `
                <div class="pwa-push-guide-card">
                    <div class="pwa-push-guide-head">
                        <span class="pwa-push-guide-icon" aria-hidden="true">${ICONS.lock}</span>
                        <h3 class="pwa-push-guide-title" id="pwaPushGuideTitle">Permiso de notificaciones bloqueado</h3>
                    </div>
                    <ol class="pwa-push-guide-steps">${stepsHtml}</ol>
                    <p class="pwa-push-guide-note">
                        Por seguridad del navegador, cuando las notificaciones fueron bloqueadas antes, debes activarlas desde los ajustes del sitio (requiere conexión <strong>HTTPS</strong>).
                    </p>
                    <button type="button" class="pwa-push-guide-btn" id="pwaPushGuideCloseBtn">Entendido</button>
                </div>
            `;

            const closeGuide = () => {
                overlay.remove();
                this.pushGuideModal = null;
            };

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closeGuide();
            });
            overlay.querySelector('#pwaPushGuideCloseBtn').addEventListener('click', closeGuide);

            document.body.appendChild(overlay);
            this.pushGuideModal = overlay;
        }

        setupPushSoftPrompt() {
            const tryShowSoftPrompt = async () => {
                if (document.getElementById('pwaPushBanner')) return;
                if (!window.pushService || !window.pushService.isSupported()) return;
                if (window.pushService.getPermissionState() !== 'default') return;
                if (this.isDismissed(STORAGE_KEYS.PUSH_DISMISSED_UNTIL)) return;

                const sb = window.supabaseClient;
                if (!sb || !sb.auth) return;

                try {
                    const { data: { session } } = await sb.auth.getSession();
                    if (!session || !session.user) return;

                    const existingSub = await window.pushService.getExistingSubscription();
                    if (existingSub) return;

                    this.createPushBanner();
                } catch (err) {
                    console.warn('No se pudo evaluar soft prompt de notificaciones:', err);
                }
            };

            setTimeout(tryShowSoftPrompt, 1600);
            window.addEventListener('load', () => setTimeout(tryShowSoftPrompt, 1200));

            if (window.supabaseClient?.auth?.onAuthStateChange) {
                window.supabaseClient.auth.onAuthStateChange((_event, session) => {
                    if (session?.user) {
                        setTimeout(tryShowSoftPrompt, 800);
                    } else if (this.pushBanner) {
                        this.pushBanner.remove();
                        this.pushBanner = null;
                    }
                });
            }
        }

        createPushBanner() {
            if (document.getElementById('pwaPushBanner')) return;

            const banner = document.createElement('aside');
            banner.id = 'pwaPushBanner';
            banner.className = 'pwa-push-banner';
            banner.setAttribute('role', 'region');
            banner.setAttribute('aria-label', 'Activar notificaciones en el dispositivo');

            const installVisible = this.installContainer && getComputedStyle(this.installContainer).display !== 'none';
            if (installVisible) {
                banner.classList.add('has-install-above');
            }

            banner.innerHTML = `
                <div class="pwa-push-banner-top">
                    <span class="pwa-push-banner-icon" aria-hidden="true">${ICONS.bellBanner}</span>
                    <div class="pwa-push-banner-copy">
                        <p class="pwa-push-banner-title">Activa las notificaciones</p>
                        <p class="pwa-push-banner-desc">Recibe un aviso en tu celular cuando te etiqueten en mensajes, eventos o dibujos.</p>
                    </div>
                    <button type="button" class="pwa-push-banner-close" id="pwaPushBannerClose" aria-label="Cerrar recordatorio de notificaciones">
                        ${ICONS.close}
                    </button>
                </div>
                <div class="pwa-push-banner-actions">
                    <button type="button" class="pwa-push-btn-later" id="pwaPushBannerLater">Ahora no</button>
                    <button type="button" class="pwa-push-btn-enable" id="pwaPushBannerEnable">
                        ${ICONS.bell}<span>Activar</span>
                    </button>
                </div>
            `;

            const closeBtn = banner.querySelector('#pwaPushBannerClose');
            const laterBtn = banner.querySelector('#pwaPushBannerLater');
            const enableBtn = banner.querySelector('#pwaPushBannerEnable');

            closeBtn.addEventListener('click', () => this.dismissPushBanner(7));
            laterBtn.addEventListener('click', () => this.dismissPushBanner(7));

            enableBtn.addEventListener('click', async () => {
                enableBtn.disabled = true;
                enableBtn.innerHTML = '<span>Activando...</span>';

                const res = await window.pushService.subscribe();
                if (res.success) {
                    if (window.syncService) {
                        window.syncService.showToast('Notificaciones push activadas con éxito', 'success');
                    }
                    this.dismissPushBanner(365);
                } else {
                    enableBtn.disabled = false;
                    enableBtn.innerHTML = `${ICONS.bell}<span>Activar</span>`;

                    if (window.pushService.getPermissionState() === 'denied') {
                        this.dismissPushBanner(7);
                        this.showBlockedPermissionGuide();
                    } else if (window.syncService) {
                        window.syncService.showToast(res.error || 'No se pudieron activar las notificaciones', 'warning');
                    }
                }
            });

            document.body.appendChild(banner);
            this.pushBanner = banner;
            requestAnimationFrame(() => banner.classList.add('is-visible'));
        }

        setupPushNotificationUI() {
            const checkAndInject = async () => {
                if (!window.pushService || !window.pushService.isSupported()) return;

                const notifPanel = document.getElementById('notifPanel');
                if (notifPanel && !document.getElementById('pwaPushToggleBtn')) {
                    const pushHeader = notifPanel.querySelector('div');
                    if (pushHeader) {
                        const pushRow = document.createElement('div');
                        pushRow.id = 'pwaPushToggleRow';
                        pushRow.style.cssText = 'padding: 8px 16px; background: #fff8fb; border-bottom: 1px solid #f0dfe8; display: flex; justify-content: space-between; align-items: center;';
                        pushRow.innerHTML = `
                            <span style="font-size: 0.76rem; color: #554450; font-weight: 600;">Notificaciones en el dispositivo:</span>
                            <button id="pwaPushToggleBtn" style="font-size: 0.72rem; color: #bf376d; font-weight: 700; background: #ffeef4; border: 1px solid rgba(236,96,144,0.3); border-radius: 20px; padding: 4px 10px; cursor: pointer; display: inline-flex; align-items: center;">
                                Comprobando...
                            </button>
                        `;
                        pushHeader.insertAdjacentElement('afterend', pushRow);

                        const toggleBtn = document.getElementById('pwaPushToggleBtn');
                        await this.updatePushToggleButton(toggleBtn);

                        toggleBtn.addEventListener('click', async () => {
                            await this.handlePushToggle(toggleBtn);
                        });
                    }
                }

                const userDropdown = document.getElementById('userDropdown');
                if (userDropdown && !document.getElementById('dropdownPushItem')) {
                    const pushItem = document.createElement('button');
                    pushItem.id = 'dropdownPushItem';
                    pushItem.className = 'dropdown-item';
                    pushItem.style.display = 'flex';
                    pushItem.style.alignItems = 'center';

                    await this.updateDropdownPushButton(pushItem);

                    pushItem.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        await this.handlePushToggle(pushItem, true);
                    });

                    const logoutBtn = userDropdown.querySelector('.dropdown-item.danger');
                    if (logoutBtn) {
                        userDropdown.insertBefore(pushItem, logoutBtn);
                    } else {
                        userDropdown.appendChild(pushItem);
                    }
                }
            };

            setTimeout(checkAndInject, 1000);
            window.addEventListener('load', checkAndInject);
            window.addEventListener('storage', checkAndInject);
        }

        async updateDropdownPushButton(btn) {
            if (!btn || !window.pushService) return;
            const existingSub = await window.pushService.getExistingSubscription();
            if (existingSub) {
                btn.innerHTML = `${ICONS.bellOff}<span>Desactivar Notificaciones</span>`;
            } else {
                btn.innerHTML = `${ICONS.bell}<span>Activar Notificaciones</span>`;
            }
        }

        async updatePushToggleButton(btn) {
            if (!btn || !window.pushService) return;
            const sub = await window.pushService.getExistingSubscription();
            if (sub) {
                btn.innerHTML = `${ICONS.check}<span>Activadas</span>`;
                btn.style.color = '#1b873f';
                btn.style.background = '#e7f7ed';
            } else {
                btn.innerHTML = `${ICONS.bell}<span>Activar avisos</span>`;
                btn.style.color = '#bf376d';
                btn.style.background = '#ffeef4';
            }
        }

        async handlePushToggle(btn, isDropdown = false) {
            btn.disabled = true;
            btn.innerHTML = '<span>Procesando...</span>';

            const sub = await window.pushService.getExistingSubscription();
            if (sub) {
                const res = await window.pushService.unsubscribe();
                if (res.success) {
                    if (isDropdown) {
                        btn.innerHTML = `${ICONS.bell}<span>Activar Notificaciones</span>`;
                    } else {
                        await this.updatePushToggleButton(btn);
                    }
                    if (window.syncService) window.syncService.showToast('Notificaciones push desactivadas', 'info');
                }
            } else {
                if (window.pushService.getPermissionState() === 'denied') {
                    this.showBlockedPermissionGuide();
                    if (isDropdown) {
                        await this.updateDropdownPushButton(btn);
                    } else {
                        await this.updatePushToggleButton(btn);
                    }
                    btn.disabled = false;
                    return;
                }

                const res = await window.pushService.subscribe();
                if (res.success) {
                    if (isDropdown) {
                        btn.innerHTML = `${ICONS.bellOff}<span>Desactivar Notificaciones</span>`;
                    } else {
                        await this.updatePushToggleButton(btn);
                    }
                    if (window.syncService) window.syncService.showToast('Notificaciones push activadas con éxito', 'success');
                } else {
                    if (window.pushService.getPermissionState() === 'denied') {
                        this.showBlockedPermissionGuide();
                    } else if (window.syncService) {
                        window.syncService.showToast(res.error || 'No se pudieron activar las notificaciones', 'warning');
                    } else {
                        alert(res.error || 'No se pudieron activar las notificaciones');
                    }
                    if (isDropdown) {
                        btn.innerHTML = `${ICONS.bell}<span>Activar Notificaciones</span>`;
                    } else {
                        await this.updatePushToggleButton(btn);
                    }
                }
            }
            btn.disabled = false;
        }
    }

    window.pwaUI = new PWAUI();
})();
