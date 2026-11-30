# Revertir los cambios de Beirut del 30 de noviembre de 2026

Los cambios de checkout, correo y WhatsApp están guardados en la rama local `local/beirut-2026-11-30`. Este procedimiento también cubre la configuración que se aplicó en Supabase, Wompi Sandbox y Google Apps Script.

## Cambios locales

Para volver al código de `main`, comprueba primero que el árbol de trabajo esté limpio y cambia de rama. La rama local conservará sus tres commits.

```bash
git status --short
git switch main
```

Para deshacer los tres cambios dentro de la rama local y conservar su historial, crea los commits de reversión del más reciente al más antiguo.

```bash
git switch local/beirut-2026-11-30
git revert --no-edit 9e5a6b4 53260a3 8fc55a8
git status --short --branch
```

- `9e5a6b4` corresponde al aviso al dueño por WhatsApp.
- `53260a3` corresponde al correo de confirmación por Gmail.
- `8fc55a8` corresponde al checkout, los datos locales de prueba y la confirmación de Wompi.

Para deshacer un solo bloque, ejecuta `git revert <commit>` con su identificador. Si Git señala un conflicto, revisa los cambios relacionados antes de usar `git revert --continue`. Puedes cancelar una reversión en curso con `git revert --abort`. El stash **Cambios locales antes del pull** corresponde a trabajo anterior.

## Cambios en los servicios externos

Los comandos de Git anteriores afectan al repositorio local. Para volver también a la configuración previa, usa este orden.

1. En **Wompi → Desarrollo → Programadores**, activa la vista **Sandbox** y restaura el valor previo de **URL de Eventos**. Antes de esta configuración, el campo estaba vacío. Aplica el cambio solo en Sandbox.
2. En Supabase, revisa la versión activa de `wompi-checkout` para identificar cualquier publicación posterior que debas conservar. La versión anterior a estos cambios era la **5** y su código coincide con el commit `53f66aa`. Puedes volver a publicar esa copia desde un árbol de trabajo separado, con la CLI de Supabase ya autenticada y desde la raíz del repositorio. [Despliegue de Edge Functions](https://supabase.com/docs/guides/functions/deploy)

   ```bash
   git worktree add --detach ../beirut-rollback 53f66aa
   cd ../beirut-rollback
   supabase functions deploy wompi-checkout --project-ref unjojlgwgbcxyxqqkjbe --no-verify-jwt
   cd -
   git worktree remove ../beirut-rollback
   ```
3. En **Supabase → Edge Functions → Secrets**, revisa `GMAIL_ORDER_EMAIL_WEBHOOK_URL` y `GMAIL_ORDER_EMAIL_WEBHOOK_SECRET`. Retira los valores añadidos para esta integración. Si se añadió `WOMPI_EVENTS_SECRET` solo para esta prueba, retíralo. Si ya existía, restaura su valor anterior. Si llegaste a activar WhatsApp, retira únicamente los secretos `WHATSAPP_BUSINESS_*` dedicados a estos avisos. [Secretos de Edge Functions](https://supabase.com/docs/guides/functions/secrets)
4. En el proyecto **Beirut Email** de Google Apps Script, abre **Implementar → Gestionar implementaciones** y archiva la implementación web. Conserva el proyecto para poder reactivarla. [Gestión de implementaciones en Apps Script](https://developers.google.com/apps-script/concepts/deployments)
5. Conserva los pedidos de prueba y las columnas de seguimiento `confirmation_email_claimed_at`, `whatsapp_notification_claimed_at` y `whatsapp_notification_message_id`. La versión anterior funciona con esas columnas presentes.

## Comprobación

Confirma que `wompi-checkout` responde y que devuelve `ready: true` en el ambiente esperado. En Wompi, verifica el valor de **URL de Eventos** de Sandbox. En Apps Script, verifica que la implementación web figure como archivada.
