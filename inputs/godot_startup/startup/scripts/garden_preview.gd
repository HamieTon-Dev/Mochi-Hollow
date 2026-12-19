extends Control
const UI = preload("res://startup/scripts/intro_ui.gd")
var back: Button

func _ready() -> void:
	UI.cover(self, "res://assets/mochi_hollow/world/sprout_meadow/scenes/meadow_scene_world_720x1280.png")
	back = UI.button_at(self, "Back to menu", Rect2(20, 42, 290, 76), false)
	back.pressed.connect(func(): get_tree().change_scene_to_file("res://startup/scenes/main_menu_demo.tscn"))
	resized.connect(_fit)
	_fit()

func _fit() -> void:
	if is_instance_valid(back):
		var scale_factor := minf(size.x / 720.0, size.y / 1280.0)
		back.scale = Vector2.ONE * scale_factor
		back.position = Vector2(24,44) * scale_factor
