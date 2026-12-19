extends Control
## Temporary functional menu for evaluating the intro. Replace via boot.tscn.
const UI = preload("res://startup/scripts/intro_ui.gd")
const GARDEN = "res://assets/mochi_hollow/world/sprout_meadow/scenes/meadow_scene_world_720x1280.png"
const PET = "res://assets/mochi_hollow/pets/pet_00_sproutbun/portrait_256.png"
var design: Control

func _ready() -> void:
	UI.cover(self, GARDEN)
	var shade := ColorRect.new()
	shade.color = Color(0.19, 0.29, 0.17, 0.18)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(shade)
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	design = Control.new()
	design.size = Vector2(720,1280)
	design.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(design)
	resized.connect(_fit)
	_fit()

	var panel := Panel.new()
	panel.position = Vector2(61,250)
	panel.size = Vector2(598,778)
	var panel_style := UI.rounded(Color("#fff5df"), Color("#534456"), 52, 4)
	panel_style.shadow_color = Color(0.20,0.14,0.19,0.28)
	panel_style.shadow_size = 14
	panel_style.shadow_offset = Vector2(0,8)
	panel.add_theme_stylebox_override("panel", panel_style)
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	design.add_child(panel)
	UI.wordmark(design, 270, 0.72)
	var pet := TextureRect.new()
	pet.texture = load(PET) as Texture2D
	pet.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pet.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	pet.position = Vector2(220,464)
	pet.size = Vector2(280,280)
	pet.mouse_filter = Control.MOUSE_FILTER_IGNORE
	design.add_child(pet)
	UI.label_at(design, "Welcome to your little hollow.", UI.NUNITO, 26, UI.PLUM, Rect2(75,735,570,52))
	var play := UI.button_at(design, "Enter the Hollow", Rect2(123,806,474,92))
	play.pressed.connect(func(): get_tree().change_scene_to_file("res://startup/scenes/garden_preview.tscn"))
	var replay := UI.button_at(design, "Replay intro", Rect2(190,918,340,64), false)
	replay.pressed.connect(func(): get_tree().change_scene_to_file("res://startup/scenes/boot.tscn"))
	print("[Mochi startup] Demo menu ready")

func _fit() -> void:
	if not is_instance_valid(design):
		return
	var fit := minf(size.x/720.0, size.y/1280.0)
	design.scale = Vector2.ONE * fit
	design.position = (size - Vector2(720,1280) * fit) * 0.5
