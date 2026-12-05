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
        setText(option, '日本語');
    }
}

const THEME = {
    name: 'Lattice Web',
    author: 'shishen575_dev',
    license: 'MIT',
    url: 'https://github.com/SHB2-dev/Lattice-Web-Addon',
    baseAuthor: 'kuba6000',
    baseLicense: 'LGPL-3.0-or-later'
};

// Every write is guarded: an unchanged value written again is still a DOM change and would wake the observer.
function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
}

function replaceIn(node, from, to) {
    if (node.textContent.includes(from)) node.textContent = node.textContent.replace(from, to);
}

/** The About view always describes the default theme; describe this one instead and credit the one it builds on. */
function describeTheme(root) {
    if (!location.hash.startsWith('#/about')) return;
    for (const section of root.querySelectorAll('section')) {
        const links = section.querySelectorAll(':scope > a');
        const strong = section.querySelector(':scope > strong');
        const lines = section.querySelectorAll(':scope > p:not(.lw-based-on)');
        if (links.length !== 1 || !strong || lines.length !== 2 || section.querySelector('table')) continue;
        setText(strong, THEME.name);
        replaceIn(lines[0], THEME.baseAuthor, THEME.author);
        replaceIn(lines[1], THEME.baseLicense, THEME.license);
        if (links[0].href !== THEME.url) links[0].href = THEME.url;
        let based = section.querySelector(':scope > p.lw-based-on');
        if (!based) {
            based = document.createElement('p');
            based.className = 'lw-based-on';
            section.insertBefore(based, links[0]);
        }
        // The app has already translated the author line, so it tells which language the page is in.
        setText(based, lines[0].textContent.includes('作者')
            ? `${THEME.baseAuthor} さんの標準テーマ（${THEME.baseLicense}）をもとにしています`
            : `Based on the default theme by ${THEME.baseAuthor} (${THEME.baseLicense})`);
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

        const update = () => {
            addLanguageOption(root);
            describeTheme(root);
        };
        update();
        const observer = new MutationObserver(update);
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
