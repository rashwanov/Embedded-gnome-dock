import St from 'gi://St';
import Cairo from 'cairo';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

<<<<<<< HEAD
const SCHEMA = 'org.gnome.shell.extensions.embedded-dock';

// Filled from the settings window by _loadSettings()
let COLOR, BORDER, RADIUS, FLARE, DOCK_RADIUS, MENU_RADIUS, CSS_COLOR, DOCK_STYLE;

=======
// Tweak these
const COLOR = [42, 34, 54];   // #2a2236: frame, dock, menus and top bar
const BORDER = 6;             // frame thickness (left, right, bottom)
const RADIUS = 20;            // desktop corners
const FLARE = 20;             // curve where the dock meets the frame
const DOCK_RADIUS = 22;       // dock top corners
const MENU_RADIUS = 24;       // bottom corners of top bar menus

const CSS_COLOR = `rgb(${COLOR.join(',')})`;
const DOCK_STYLE = `background-color: ${CSS_COLOR}; border: none; box-shadow: none; ` +
    `border-radius: ${DOCK_RADIUS}px ${DOCK_RADIUS}px 0 0; margin-bottom: 0;`;
>>>>>>> f5c6ed85dca0fbfc7480c67eacc6ebb7ba400946
// See-through, so the frame behind gives the bar exactly the same color
const PANEL_STYLE = 'background-color: transparent; background-image: none; ' +
    'background-gradient-direction: none; border: none; box-shadow: none; border-image: none;';
const PANEL_BOX_STYLE = 'background-color: transparent; border-image: none;';

function find(actor, match) {
    if (match(actor))
        return actor;
    for (const child of actor.get_children()) {
        const hit = find(child, match);
        if (hit)
            return hit;
    }
    return null;
}

export default class EmbeddedDock extends Extension {
<<<<<<< HEAD
    _loadSettings() {
        const hex = /^#[0-9a-f]{6}$/i;
        let color = this._settings.get_string('color');
        if (!hex.test(color))
            color = this._settings.get_default_value('color').unpack();
        COLOR = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
        BORDER = this._settings.get_int('border');
        RADIUS = this._settings.get_int('radius');
        FLARE = this._settings.get_int('flare');
        DOCK_RADIUS = this._settings.get_int('dock-radius');
        MENU_RADIUS = this._settings.get_int('menu-radius');

        CSS_COLOR = `rgb(${COLOR.join(',')})`;
        DOCK_STYLE = `background-color: ${CSS_COLOR}; border: none; box-shadow: none; ` +
            `border-radius: ${DOCK_RADIUS}px ${DOCK_RADIUS}px 0 0; margin-bottom: 0;`;
    }

    enable() {
        this._settings = this.getSettings(SCHEMA);
        this._loadSettings();
        // Apply changes from the settings window straight away
        this._settingsId = this._settings.connect('changed', () => {
            this._loadSettings();
            this._key = null;
            this._place();
        });

        this._frame = new St.DrawingArea({reactive: false});
        Main.layoutManager.addChrome(this._frame, {trackFullscreen: true});
        this._repaintId = this._frame.connect('repaint', () => this._draw());
=======
    enable() {
        this._frame = new St.DrawingArea({reactive: false});
        Main.layoutManager.addChrome(this._frame, {trackFullscreen: true});
        this._frame.connect('repaint', () => this._draw());
>>>>>>> f5c6ed85dca0fbfc7480c67eacc6ebb7ba400946

        // Invisible strips so maximized windows stay inside the frame
        this._struts = ['top', 'left', 'right', 'bottom'].map(side => {
            const actor = new St.Widget({reactive: false});
            Main.layoutManager.addChrome(actor, {affectsStruts: true, trackFullscreen: true});
            return [side, actor];
        });

        this._panelStyle = Main.panel.get_style();
        this._panelBoxStyle = Main.layoutManager.panelBox.get_style();
        this._stylePanel();

        this._menus = new Map();

        this._monitorsId = Main.layoutManager.connect('monitors-changed', () => this._place());
        this._showingId = Main.overview.connect('showing', () => (this._frame.opacity = 0));
        this._hiddenId = Main.overview.connect('hidden', () => (this._frame.opacity = 255));
        // The panel and dock slide around, so check where they are after each paint
        this._paintId = global.stage.connect('after-paint', () => this._update());
        this._place();
    }

    // Re-applied after each paint, in case something replaces it after login
    _stylePanel() {
        const box = Main.layoutManager.panelBox;
        if (Main.panel.get_style() !== PANEL_STYLE)
            Main.panel.set_style(PANEL_STYLE);
        if (box.get_style() !== PANEL_BOX_STYLE)
            box.set_style(PANEL_BOX_STYLE);
    }

    _attachDock() {
        const ui = Main.layoutManager.uiGroup;
        const dock = ui.get_children().find(a => a.name === 'dashtodockContainer');
        const bg = dock && find(dock, a => a.has_style_class_name?.('dash-background'));
        if (!bg)
            return;
        this._dock = dock;
        this._bg = bg;
        this._bgStyle = bg.get_style();
        // Dash to Dock can rebuild its dock, then we attach to the new one
        this._destroyId = bg.connect('destroy', () => (this._bg = this._dock = null));
    }

    // Pick up every top bar menu, including ones other extensions add later
    _trackMenus() {
        for (const {menu} of Object.values(Main.panel.statusArea)) {
            if (!menu?.box || !menu.actor || this._menus.has(menu))
                continue;
            const saved = {boxStyle: menu.box.get_style(), actorStyle: menu.actor.get_style()};
            saved.destroyId = menu.actor.connect('destroy', () => this._menus.delete(menu));
            menu.actor.set_style('-arrow-rise: 0px; -boxpointer-gap: 0px;');
            this._menus.set(menu, saved);
        }
    }

    // The menu on screen, preferring the one opening over one still fading out
    _activeMenu() {
        const shown = [...this._menus.keys()].filter(a => a.actor.visible && a.box.mapped);
        return shown.find(a => a.isOpen) ?? shown[0];
    }

    // Where the visible panel ends and where the dock currently is
    _geometry() {
        const m = Main.layoutManager.primaryMonitor;
        const box = Main.layoutManager.panelBox;
        const panelBottom = box.visible
            ? box.get_transformed_position()[1] - m.y + box.height : 0;
        const geo = {top: Math.round(Math.max(BORDER, panelBottom)), dock: null};

        if (this._bg?.mapped) {
            const [x, y] = this._bg.get_transformed_position();
            const [width] = this._bg.get_transformed_size();
            geo.dock = [x - m.x, y - m.y, width].map(Math.round);
        }
        const menu = this._activeMenu();
        if (menu) {
            const [x, y] = menu.box.get_transformed_position();
            const [width, height] = menu.box.get_transformed_size();
            const left = Math.round(x - m.x), right = Math.round(x + width - m.x);
            geo.menu = {left, right, bottom: Math.round(y + height - m.y),
                onLeft: left <= BORDER + 1, onRight: right >= m.width - BORDER - 1};
        }
        return geo;
    }

    _update() {
        if (!Main.layoutManager.primaryMonitor)
            return;
        if (!this._bg)
            this._attachDock();
        // Dash to Dock rewrites this style at times, so put ours back
        if (this._bg && this._bg.get_style() !== DOCK_STYLE)
            this._bg.set_style(DOCK_STYLE);
        this._stylePanel();
        this._restack();

        this._trackMenus();
        this._dockMenus();
        const key = JSON.stringify(this._geometry());
        if (key !== this._key) {
            this._key = key;
            this._frame.queue_repaint();
        }
    }

    // Pull open menus flush against the top bar, and a frame side if close
    _dockMenus() {
        const m = Main.layoutManager.primaryMonitor;
        const {top} = this._geometry();
        const snap = BORDER + RADIUS + FLARE;

        for (const {actor, box} of this._menus.keys()) {
            if (!actor.visible || !box.mapped)
                continue;
            const [x, y] = box.get_transformed_position();
            const [width] = box.get_transformed_size();
            // Where the box would be without our offset
            const x0 = x - actor.translation_x, y0 = y - actor.translation_y;
            const gapLeft = x0 - m.x, gapRight = m.x + m.width - (x0 + width);
            const onLeft = gapLeft < snap;
            const onRight = !onLeft && gapRight < snap;
            let dx = 0;
            if (onLeft)
                dx = Math.round(BORDER - gapLeft);
            else if (onRight)
                dx = Math.round(gapRight - BORDER);
            const dy = Math.round(m.y + top - y0);

            if (actor.translation_x !== dx)
                actor.translation_x = dx;
            if (actor.translation_y !== dy)
                actor.translation_y = dy;

            // Corners touching the bar or a frame side stay square
            const r = `${MENU_RADIUS}px`;
            const corners = `0 0 ${onRight ? 0 : r} ${onLeft ? 0 : r}`;
            const style = `background-color: ${CSS_COLOR}; border: none; box-shadow: none; ` +
                `margin: 0; border-radius: ${corners};`;
            if (box.get_style() !== style)
                box.set_style(style);
        }
    }

    // Keep the frame right under the top bar so nothing gets between them,
    // and the dock above the frame so its icons stay visible
    _restack() {
        const ui = Main.layoutManager.uiGroup;
        const panelBox = Main.layoutManager.panelBox;
        let children = ui.get_children();
        if (!children.includes(panelBox))
            return;
        if (children.indexOf(this._frame) !== children.indexOf(panelBox) - 1) {
            ui.set_child_below_sibling(this._frame, panelBox);
            children = ui.get_children();
        }
        if (children.includes(this._dock) &&
            children.indexOf(this._dock) < children.indexOf(this._frame))
            ui.set_child_above_sibling(this._dock, this._frame);
    }

    _place() {
        const m = Main.layoutManager.primaryMonitor;
        if (!m)
            return;
        this._frame.set_position(m.x, m.y);
        this._frame.set_size(m.width, m.height);
        const rects = {
            top: [m.x, m.y, m.width, BORDER],
            bottom: [m.x, m.y + m.height - BORDER, m.width, BORDER],
            left: [m.x, m.y, BORDER, m.height],
            right: [m.x + m.width - BORDER, m.y, BORDER, m.height],
        };
        for (const [side, actor] of this._struts) {
            const [x, y, width, height] = rects[side];
            actor.set_position(x, y);
            actor.set_size(width, height);
        }
        this._frame.queue_repaint();
    }

    _draw() {
        const cr = this._frame.get_context();
        const [w, h] = this._frame.get_surface_size();
        const {top, dock, menu} = this._geometry();
        const t = BORDER, R = RADIUS, b = h - BORDER, PI = Math.PI;

        // Everything outside this "hole" gets painted
        cr.setFillRule(Cairo.FillRule.EVEN_ODD);
        cr.rectangle(0, 0, w, h);
        cr.newSubPath();
        const depth = menu ? Math.max(0, menu.bottom - top) : 0;
        const mr = Math.min(FLARE, depth / 2);
        const MR = menu ? Math.min(MENU_RADIUS, depth / 2, (menu.right - menu.left) / 2) : 0;
        // A menu in a top corner replaces that corner
        if (menu?.onRight)
            cr.arc(w - t - mr, menu.bottom + mr, mr, -PI / 2, 0);
        else
            cr.arc(w - t - R, top + R, R, -PI / 2, 0);
        cr.arc(w - t - R, b - R, R, 0, PI / 2);
        if (dock) {
            const [left, dockTop, width] = dock;
            // The curves shrink as the dock slides out of sight
            const r = Math.min(FLARE, (b - dockTop) / 2);
            if (r > 0) {
                cr.arc(left + width + r, b - r, r, PI / 2, PI);
                cr.arc(left - r, b - r, r, 0, PI / 2);
            }
        }
        cr.arc(t + R, b - R, R, PI / 2, PI);
        if (menu?.onLeft) {
            cr.arc(t + mr, menu.bottom + mr, mr, PI, 3 * PI / 2);
            cr.arcNegative(menu.right - MR, menu.bottom - MR, MR, PI / 2, 0);
            cr.arc(menu.right + mr, top + mr, mr, PI, 3 * PI / 2);
        } else {
            cr.arc(t + R, top + R, R, PI, 3 * PI / 2);
            if (menu) {
                cr.arc(menu.left - mr, top + mr, mr, -PI / 2, 0);
                cr.arcNegative(menu.left + MR, menu.bottom - MR, MR, PI, PI / 2);
                if (!menu.onRight) {
                    cr.arcNegative(menu.right - MR, menu.bottom - MR, MR, PI / 2, 0);
                    cr.arc(menu.right + mr, top + mr, mr, PI, 3 * PI / 2);
                }
            }
        }
        cr.closePath();

        cr.setSourceRGBA(...COLOR.map(c => c / 255), 1);
        cr.fill();
        cr.$dispose();
    }

    disable() {
<<<<<<< HEAD
        this._settings.disconnect(this._settingsId);
        this._settings = null;
=======
>>>>>>> f5c6ed85dca0fbfc7480c67eacc6ebb7ba400946
        global.stage.disconnect(this._paintId);
        Main.layoutManager.disconnect(this._monitorsId);
        Main.overview.disconnect(this._showingId);
        Main.overview.disconnect(this._hiddenId);
        if (this._bg) {
            this._bg.disconnect(this._destroyId);
            this._bg.set_style(this._bgStyle);
        }
        for (const [menu, {boxStyle, actorStyle, destroyId}] of this._menus) {
            menu.actor.disconnect(destroyId);
            menu.box.set_style(boxStyle);
            menu.actor.set_style(actorStyle);
            menu.actor.translation_x = 0;
            menu.actor.translation_y = 0;
        }
        Main.panel.set_style(this._panelStyle);
        Main.layoutManager.panelBox.set_style(this._panelBoxStyle);
        for (const [, actor] of this._struts) {
            Main.layoutManager.removeChrome(actor);
            actor.destroy();
        }
<<<<<<< HEAD
        this._frame.disconnect(this._repaintId);
        Main.layoutManager.removeChrome(this._frame);
        this._frame.destroy();
        this._frame = null;
        this._bg = this._dock = this._struts = this._key = null;
=======
        Main.layoutManager.removeChrome(this._frame);
        this._frame.destroy();
        this._frame = this._bg = this._dock = this._struts = this._key = null;
>>>>>>> f5c6ed85dca0fbfc7480c67eacc6ebb7ba400946
    }
}
