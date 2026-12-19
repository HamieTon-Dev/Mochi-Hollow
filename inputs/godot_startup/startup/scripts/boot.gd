extends Node
## Entry point: replace main_menu_scene in boot.tscn with the final game's scene.
@export_file("*.tscn") var main_menu_scene: String = "res://startup/scenes/main_menu_demo.tscn"
@export_range(0.0, 10.0, 0.1) var studio_hold := 1.2
@export_range(0.0, 10.0, 0.1) var game_hold := 2.0
@export_range(0.2, 4.0, 0.1) var melt_duration := 1.15

const Overlay = preload("res://startup/scripts/boot_overlay.gd")

func _ready() -> void:
	# The overlay lives as a root sibling. SceneTree can replace this boot scene
	# with the real menu without freeing the animation.
	call_deferred("_launch")

func _launch() -> void:
	var overlay := CanvasLayer.new()
	overlay.name = "MochiStartupOverlay"
	overlay.set_script(Overlay)
	overlay.target_scene = main_menu_scene
	overlay.studio_hold = studio_hold
	overlay.game_hold = game_hold
	overlay.melt_duration = melt_duration
	get_tree().root.add_child(overlay)
