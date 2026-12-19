extends RefCounted
## Small design helpers for the startup and demo screens.

const NUNITO = preload("res://startup/fonts/Nunito-Bold.ttf")
const DISPLAY = preload("res://startup/fonts/Fraunces-Bold.ttf")
const MONO = preload("res://startup/fonts/DMMono-Regular.ttf")
const PLUM = Color("#534456")
const CREAM = Color("#fff5df")

static func cover(parent: Control, path: String) -> TextureRect:
	var result := TextureRect.new()
	result.texture = load(path) as Texture2D
	result.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	result.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	result.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(result)
	result.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	return result

static func rect(parent: Control, fill: Color, bounds: Rect2) -> ColorRect:
	var result := ColorRect.new()
	result.color = fill
	result.position = bounds.position
	result.size = bounds.size
	result.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(result)
	return result

static func label_at(parent: Control, words: String, typeface: Font, point_size: int,
		fill: Color, bounds: Rect2, outline: int = 0, outline_color: Color = CREAM) -> Label:
	var result := Label.new()
	result.text = words
	result.position = bounds.position
	result.size = bounds.size
	result.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	result.add_theme_font_override("font", typeface)
	result.add_theme_font_size_override("font_size", point_size)
	result.add_theme_color_override("font_color", fill)
	if outline > 0:
		result.add_theme_color_override("font_outline_color", outline_color)
		result.add_theme_constant_override("outline_size", outline)
	result.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(result)
	return result

static func rounded(fill: Color, edge: Color, radius: int = 30, border: int = 3) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = edge
	style.set_border_width_all(border)
	style.set_corner_radius_all(radius)
	style.anti_aliasing = true
	style.anti_aliasing_size = 1.5
	return style

static func button_at(parent: Control, words: String, bounds: Rect2, primary: bool = true) -> Button:
	var b := Button.new()
	b.text = words
	b.position = bounds.position
	b.size = bounds.size
	b.add_theme_font_override("font", NUNITO)
	b.add_theme_font_size_override("font_size", 30 if primary else 24)
	b.add_theme_color_override("font_color", PLUM)
	b.add_theme_color_override("font_hover_color", PLUM)
	b.add_theme_color_override("font_pressed_color", PLUM)
	b.add_theme_stylebox_override("normal", rounded(Color("#b9e1ae") if primary else CREAM, PLUM, 27, 3))
	b.add_theme_stylebox_override("hover", rounded(Color("#d1edbd") if primary else Color("#ffffff"), PLUM, 27, 3))
	b.add_theme_stylebox_override("pressed", rounded(Color("#93c68b") if primary else Color("#f0dfbf"), PLUM, 27, 3))
	b.add_theme_stylebox_override("focus", rounded(Color(0,0,0,0), Color("#e4b657"), 27, 4))
	parent.add_child(b)
	return b

## Exact wordmark, kept editable rather than painted into the illustration.
static func wordmark(parent: Control, y: float, scale: float = 1.0) -> Control:
	var group := Control.new()
	group.position = Vector2((720.0 - 720.0 * scale) * 0.5, y)
	group.size = Vector2(720, 280)
	group.scale = Vector2.ONE * scale
	group.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(group)
	# Warm plum shadow; pale cream rim; colored lettering.
	label_at(group, "Mochi", DISPLAY, 119, Color("#70516b"), Rect2(0, 8, 720, 135), 14, Color("#70516b"))
	label_at(group, "Mochi", DISPLAY, 119, Color("#68965f"), Rect2(0, 0, 720, 135), 9, CREAM)
	label_at(group, "Hollow", DISPLAY, 108, Color("#70516b"), Rect2(0, 120, 720, 136), 14, Color("#70516b"))
	label_at(group, "Hollow", DISPLAY, 108, Color("#bc7b50"), Rect2(0, 112, 720, 136), 9, CREAM)
	label_at(group, "™", NUNITO, 27, PLUM, Rect2(558, 129, 38, 40), 3, CREAM)
	return group
