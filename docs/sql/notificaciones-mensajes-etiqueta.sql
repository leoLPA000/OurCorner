-- ============================================================================
-- 🔔 NOTIFICACIONES POR ETIQUETAS EN MENSAJES + LIMPIEZA AL LEER
-- Ejecutar en: Supabase Dashboard → SQL Editor → New Query → Run
-- ============================================================================

-- 1. Permitir insertar notificaciones de tipo 'mensaje_etiqueta' a admins/super_admin
DROP POLICY IF EXISTS "notif_insert_mensaje" ON public.notificaciones;

CREATE POLICY "notif_insert_mensaje" ON public.notificaciones
    FOR INSERT TO authenticated
    WITH CHECK (
        auth.uid() = sender_id
        AND tipo = 'mensaje_etiqueta'
        AND public.current_user_is_admin()
    );

-- 2. Permitir que el destinatario elimine de la base de datos sus propias notificaciones ya leídas
DROP POLICY IF EXISTS "notif_delete" ON public.notificaciones;
DROP POLICY IF EXISTS "notif_delete_recipient" ON public.notificaciones;

CREATE POLICY "notif_delete_recipient" ON public.notificaciones
    FOR DELETE TO authenticated
    USING (auth.uid() = recipient_id);
