import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const SIZES = [
    ['border', 'Frame thickness'],
    ['radius', 'Desktop corners'],
    ['flare', 'Curve where the dock and menus meet the frame'],
    ['dock-radius', 'Dock corners'],
    ['menu-radius', 'Menu corners'],
];

export default class EmbeddedDockPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings('org.gnome.shell.extensions.embedded-dock');
        const page = new Adw.PreferencesPage();
        const group = new Adw.PreferencesGroup({title: 'Appearance'});
        page.add(group);
        window.add(page);

        const button = new Gtk.ColorDialogButton({
            dialog: new Gtk.ColorDialog({with_alpha: false}),
            valign: Gtk.Align.CENTER,
        });
        const showColor = () => {
            const rgba = new Gdk.RGBA();
            if (rgba.parse(settings.get_string('color')))
                button.set_rgba(rgba);
        };
        showColor();
        button.connect('notify::rgba', () => {
            const {red, green, blue} = button.get_rgba();
            const hex = [red, green, blue]
                .map(c => Math.round(c * 255).toString(16).padStart(2, '0'))
                .join('');
            settings.set_string('color', `#${hex}`);
        });
        const colorRow = new Adw.ActionRow({
            title: 'Color',
            subtitle: 'Dark colors keep the top bar text readable',
        });
        colorRow.add_suffix(button);
        group.add(colorRow);

        for (const [key, title] of SIZES) {
            const [, [min, max]] = settings.settings_schema.get_key(key)
                .get_range().recursiveUnpack();
            const row = Adw.SpinRow.new_with_range(min, max, 1);
            row.title = title;
            settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
            group.add(row);
        }

        const reset = new Gtk.Button({label: 'Reset to defaults', halign: Gtk.Align.CENTER, margin_top: 18});
        reset.connect('clicked', () => {
            for (const key of ['color', ...SIZES.map(([name]) => name)])
                settings.reset(key);
            showColor();
        });
        group.add(reset);
    }
}
