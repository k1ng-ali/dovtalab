import { ref } from 'vue'
import html2canvas from 'html2canvas'
import { http } from '@/shared/api/http'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import i18n from '@/shared/i18n'

const { t } = i18n.global

/** Аватар через прокси-эндпоинт бэкенда (обход CORS t.me). null — не загрузился. */
async function fetchAvatarViaProxy(): Promise<string | null> {
    try {
        const resp = await http.get('/users/me/avatar-proxy', {
            responseType: 'blob',
        })
        return await new Promise((resolve) => {
            const reader = new FileReader()
            reader.onload  = () => resolve(reader.result as string)
            reader.onerror = () => resolve(null)
            reader.readAsDataURL(resp.data)
        })
    } catch {
        return null
    }
}

/** Фото в копии карточки — data URL: чужую картинку html2canvas нарисовать не может. */
async function inlineAvatar(root: HTMLElement): Promise<void> {
    const avatar = root.querySelector<HTMLElement>('[data-avatar]')
    if (!avatar) return
    const url = await fetchAvatarViaProxy()
    if (url) {
        avatar.style.backgroundImage = `url("${url}")`
        return
    }
    // Без фото — первая буква имени
    avatar.style.backgroundImage = 'none'
    avatar.style.fontWeight = '800'
    avatar.textContent = root.querySelector('.passport__name')?.textContent?.trim()[0] ?? ''
}

/**
 * Иконки @iconify-vue хранят контур в CSS-классах (d: path(…)), и на снимке пропадают.
 * В копии карточки переносим контур и цвет в атрибуты.
 */
function inlineIcons(root: HTMLElement): void {
    root.querySelectorAll<SVGPathElement>('svg path:not([d])').forEach((path) => {
        const style = getComputedStyle(path)
        const d = style.getPropertyValue('d').match(/^path\("(.+)"\)$/)?.[1]
        if (!d) return
        path.setAttribute('d', d)
        path.setAttribute('fill', style.fill)
        path.setAttribute('opacity', style.opacity)
    })
}

export function usePassportExport() {
    const exporting = ref(false)

    const toBlob = async (el: HTMLElement): Promise<Blob> => {
        const clone = el.cloneNode(true) as HTMLElement
        clone.style.position      = 'fixed'
        clone.style.top           = '-9999px'
        clone.style.left          = '-9999px'
        clone.style.zIndex        = '-1'
        clone.style.pointerEvents = 'none'
        document.body.appendChild(clone)

        try {
            await inlineAvatar(clone)
            inlineIcons(clone)
            // Углы прямые: мессенджеры жмут фото в JPEG, и прозрачные уголки стали бы чёрными
            clone.querySelector<HTMLElement>('.passport')?.style.setProperty('border-radius', '0')

            const canvas = await html2canvas(clone, {
                scale: 2,   // 540×675 → 1080×1350
                useCORS: false,
                allowTaint: false,
                backgroundColor: null,
                logging: false,
                width:  clone.offsetWidth,
                height: clone.offsetHeight,
            })

            return new Promise((resolve, reject) => {
                canvas.toBlob(
                    blob => blob ? resolve(blob) : reject(new Error('toBlob failed')),
                    'image/png',
                )
            })
        } finally {
            document.body.removeChild(clone)
        }
    }

    const download = async (el: HTMLElement, filename = 'dovtalab-passport.png') => {
        exporting.value = true
        try {
            const blob = await toBlob(el)

            if (Capacitor.isNativePlatform()) {
                // На Android сохраняем в папку Downloads через Filesystem
                const base64 = await blobToBase64(blob)
                await Filesystem.writeFile({
                    path: filename,
                    data: base64,
                    directory: Directory.Documents,
                })
            } else {
                // Браузер — стандартное скачивание через <a>
                const url = URL.createObjectURL(blob)
                const a   = document.createElement('a')
                a.href     = url
                a.download = filename
                document.body.appendChild(a)
                a.click()
                document.body.removeChild(a)
                URL.revokeObjectURL(url)
            }
        } finally {
            exporting.value = false
        }
    }

    const share = async (el: HTMLElement) => {
        exporting.value = true
        try {
            const blob = await toBlob(el)

            if (Capacitor.isNativePlatform()) {
                // Capacitor Android/iOS — сохраняем во временный файл, шарим через нативный Share
                const base64 = await blobToBase64(blob)
                const fileName = `dovtalab-passport-${Date.now()}.png`

                const saved = await Filesystem.writeFile({
                    path: fileName,
                    data: base64,
                    directory: Directory.Cache,
                })

                await Share.share({
                    title: t('passport.shareTitle'),
                    text: t('passport.shareText') + '\nhttps://dovtalab.app',
                    url: saved.uri,
                    dialogTitle: t('passport.shareDialog'),
                })
            } else {
                // Браузер — Web Share API с файлом или fallback на скачивание
                const file = new File([blob], 'dovtalab-passport.png', { type: 'image/png' })
                if (navigator.canShare?.({ files: [file] })) {
                    await navigator.share({
                        title: t('passport.shareTitle'),
                        text: t('passport.shareText') + '\nhttps://dovtalab.app',
                        files: [file],
                    })
                } else {
                    await download(el)
                }
            }
        } finally {
            exporting.value = false
        }
    }

    return { exporting, share, download }
}

/** Blob → base64 строка (без data:... префикса) */
function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload  = () => {
            const result = reader.result as string
            // Filesystem.writeFile ожидает чистый base64 без префикса
            resolve(result.split(',')[1] ?? result)
        }
        reader.onerror = reject
        reader.readAsDataURL(blob)
    })
}
