// Lattice Web: the built-in AE2 Web Integration UI, plus Japanese and a live crafting tree from Lattice.
import { defaultTheme } from '../../assets/web/themes/default/theme.js';
import { jaCommon } from './ja-common.js';
import { jaTheme } from './ja-theme.js';
import { createTreeView } from './tree.js';

const isJapanese = (language) => String(language).toLowerCase().startsWith('ja');

function format(message, values, number) {
    return message.replace(/\{(\w+)\}/g, (_, name) =>
        typeof values[name] === 'number' ? number(values[name]) : String(values[name] ?? '')
    );
}

/** The shared messages live in a private dictionary of the app; Japanese is layered over the translator. */
function withJapanese(translator, language) {
    if (!isJapanese(language)) return translator;
    const pick = (key, values) => {
        if (!Object.hasOwn(jaCommon, key)) return null;
        const message = jaCommon[key];
        return format(typeof message === 'object' ? message.other : message, values, translator.number);
    };
    return {
        ...translator,
        common: (key, values = {}) => pick(key, values) ?? translator.common(key, values),
        duration(milliseconds) {
            let remaining = Math.max(0, milliseconds);
            if (remaining >= 60000) remaining = Math.floor(remaining / 1000) * 1000;
            const parts = [];
            for (const [unit, size] of [
                ['durationDays', 86400000],
                ['durationHours', 3600000],
                ['durationMinutes', 60000]
            ]) {
                const count = Math.floor(remaining / size);
                remaining %= size;
                if (count) parts.push(pick(unit, { count }));
            }
            if (remaining || !parts.length) parts.push(pick('durationSeconds', { count: remaining / 1000 }));
            return parts.join(' ');
        }
    };
}

function addLanguageOption(root) {
    for (const select of root.querySelectorAll('select#language')) {
        let option = [...select.options].find((o) => o.value === 'ja');
        if (!option) {
            option = document.createElement('option');
            option.value = 'ja';
            select.append(option);
        }
        option.textContent = '日本語';
    }
}

export default {
    id: 'lattice-web',
    name: 'Lattice Web（日本語・クラフトツリー）',
    supportedModVersion: defaultTheme.supportedModVersion,
    views: defaultTheme.views,
    mount(root, application, context) {
        context.i18n.register({ ja: jaTheme });
        const i18n = {
            register: (dictionaries) => context.i18n.register(dictionaries),
            forLanguage: (language) => withJapanese(context.i18n.forLanguage(language), language)
        };
        defaultTheme.mount(root, application, { ...context, i18n });

        addLanguageOption(root);
        const observer = new MutationObserver(() => addLanguageOption(root));
        observer.observe(root, { childList: true, subtree: true });
        context.lifetime.onCleanup(() => observer.disconnect());

        // Japanese browsers start in Japanese once; after that the user's own choice is kept.
        if (isJapanese(navigator.language) && !context.settings.get('languageChosen', false)) {
            context.settings.set('languageChosen', true);
            application.preference('language', 'ja');
        }

        createTreeView(root, application, context, new URL('../../lattice-api/', import.meta.url));
    }
};
