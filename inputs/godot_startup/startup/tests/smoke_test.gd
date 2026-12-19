extends SceneTree
## Run from this project: godot --headless --path . --fixed-fps 60 --script res://startup/tests/smoke_test.gd
var frames := 0
var failure := false

func _initialize() -> void:
	call_deferred("_test")

func _process(_delta: float) -> bool:
	frames += 1
	if frames > 1000:
		push_error("Startup smoke test timed out.")
		quit(1)
	return false

func _check(condition: bool, description: String) -> void:
	if not condition:
		failure = true
		push_error("FAIL: " + description)
	else:
		print("PASS: " + description)

func _wait_frames(count: int) -> void:
	for i in range(count):
		await process_frame

func _test() -> void:
	var err := change_scene_to_file("res://startup/scenes/boot.tscn")
	_check(err == OK, "boot loads")
	await _wait_frames(20)
	_check(root.has_node("MochiStartupOverlay"), "persistent overlay exists")
	var touch := InputEventScreenTouch.new()
	touch.pressed = true
	touch.position = Vector2(360,640)
	Input.parse_input_event(touch)
	await _wait_frames(55)
	var release := InputEventScreenTouch.new()
	release.pressed = false
	release.position = Vector2(360,640)
	Input.parse_input_event(release)
	var key := InputEventKey.new()
	key.pressed = true
	key.keycode = KEY_SPACE
	Input.parse_input_event(key)
	await _wait_frames(290)
	_check(current_scene != null and current_scene.scene_file_path.ends_with("main_menu_demo.tscn"), "main menu replaces boot")
	_check(not root.has_node("MochiStartupOverlay"), "overlay removes itself after melt")
	if current_scene != null:
		var design: Control = current_scene.get("design")
		_check(is_instance_valid(design), "menu design instantiates")
		if is_instance_valid(design):
			var enter: Button
			for child in design.get_children():
				if child is Button and child.text == "Enter the Hollow":
					enter = child
			_check(is_instance_valid(enter), "enter button exists")
			if is_instance_valid(enter):
				enter.pressed.emit()
				await _wait_frames(4)
				_check(current_scene.scene_file_path.ends_with("garden_preview.tscn"), "enter button opens sample garden")
				var back: Button = current_scene.get("back")
				_check(is_instance_valid(back), "garden back button exists")
				if is_instance_valid(back):
					back.pressed.emit()
					await _wait_frames(4)
					_check(current_scene.scene_file_path.ends_with("main_menu_demo.tscn"), "back returns to menu")
	quit(1 if failure else 0)
