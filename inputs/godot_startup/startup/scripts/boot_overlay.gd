extends CanvasLayer
const STUDIO = preload("res://startup/scripts/studio_screen.gd")
const GAME = preload("res://startup/scripts/game_splash.gd")
const MELT = preload("res://startup/shaders/mochi_melt.gdshader")

var target_scene: String
var studio_hold := 1.2
var game_hold := 2.0
var melt_duration := 1.15
var screen_display: TextureRect
var studio_view: SubViewport
var game_view: SubViewport
var studio_content: Control
var game_content: Control
var skip_allowed := false
var skip_requested := false
var active := true
var reduce_motion := false

func _ready() -> void:
	layer = 180
	process_mode = Node.PROCESS_MODE_ALWAYS
	reduce_motion = "--reduce-motion" in OS.get_cmdline_user_args()
	# Each source canvas is portrait. A full-screen presentation texture covers
	# taller displays, while the wordmark stays inside the central safe area.
	studio_view = _build_view(STUDIO)
	studio_content = studio_view.get_child(0) as Control
	game_view = _build_view(GAME)
	game_content = game_view.get_child(0) as Control
	game_view.render_target_update_mode = SubViewport.UPDATE_DISABLED

	var screen_root := Control.new()
	screen_root.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(screen_root)
	screen_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	screen_display = TextureRect.new()
	screen_display.texture = studio_view.get_texture()
	screen_display.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	screen_display.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	screen_display.mouse_filter = Control.MOUSE_FILTER_STOP
	screen_root.add_child(screen_display)
	screen_display.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	call_deferred("_run")

func _build_view(content_script: Script) -> SubViewport:
	var view := SubViewport.new()
	view.size = Vector2i(720,1280)
	view.disable_3d = true
	view.transparent_bg = false
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	var content := Control.new()
	content.size = Vector2(720,1280)
	content.set_script(content_script)
	view.add_child(content)
	add_child(view)
	return view

func _input(event: InputEvent) -> void:
	if not active:
		return
	var tap: bool = (event is InputEventScreenTouch and event.pressed) or (event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT)
	var key: bool = event is InputEventKey and event.pressed and not event.echo and (event.keycode == KEY_SPACE or event.keycode == KEY_ENTER or event.keycode == KEY_ESCAPE)
	if tap or key:
		if skip_allowed:
			skip_requested = true
		get_viewport().set_input_as_handled()

func _wait_hold(seconds: float) -> void:
	skip_requested = false
	skip_allowed = true
	var elapsed := 0.0
	while elapsed < seconds and not skip_requested:
		await get_tree().process_frame
		elapsed += get_process_delta_time()
	skip_allowed = false
	skip_requested = false

func _run() -> void:
	var tree := get_tree()
	print("[Mochi startup] Studio")
	# Initial short hold preserves the studio identity on a fast tap.
	await tree.create_timer(0.22).timeout
	await _wait_hold(studio_hold)
	var fade_out := create_tween()
	fade_out.tween_property(screen_display, "modulate:a", 0.0, 0.25)
	await fade_out.finished
	studio_view.render_target_update_mode = SubViewport.UPDATE_DISABLED
	studio_content.set_process(false)
	game_view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	screen_display.texture = game_view.get_texture()
	await tree.process_frame
	await tree.process_frame
	var fade_in := create_tween()
	fade_in.tween_property(screen_display, "modulate:a", 1.0, 0.34)
	await fade_in.finished
	print("[Mochi startup] Game splash")
	await _wait_hold(game_hold)

	# Keep the splash opaque until the new menu has actually entered the tree.
	var err := tree.change_scene_to_file(target_scene)
	if err != OK:
		push_error("Mochi startup: cannot open target scene %s (%s)" % [target_scene, error_string(err)])
		# Let the demo be recovered even if an integration path is mistyped.
		err = tree.change_scene_to_file("res://startup/scenes/main_menu_demo.tscn")
		if err != OK:
			queue_free()
			return
	await tree.process_frame
	await tree.process_frame
	print("[Mochi startup] Melting into menu")
	if reduce_motion:
		var transition := create_tween()
		transition.tween_property(screen_display, "modulate:a", 0.0, 0.25)
		await transition.finished
	else:
		var shader_material := ShaderMaterial.new()
		shader_material.shader = MELT
		shader_material.set_shader_parameter("progress", 0.0)
		screen_display.material = shader_material
		var transition := create_tween()
		transition.tween_property(shader_material, "shader_parameter/progress", 1.0, melt_duration).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
		await transition.finished
	active = false
	print("[Mochi startup] Complete")
	queue_free()
