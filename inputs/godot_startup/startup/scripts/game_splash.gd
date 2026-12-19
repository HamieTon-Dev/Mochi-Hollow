extends Control
const UI = preload("res://startup/scripts/intro_ui.gd")
const SPLASH_ART = "res://startup/art/mochi_hollow_intro.png"
var elapsed := 0.0
var sparkle_layer: Control

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	UI.cover(self, SPLASH_ART)
	UI.wordmark(self, 148)
	sparkle_layer = Control.new()
	sparkle_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sparkle_layer.size = Vector2(720,1280)
	add_child(sparkle_layer)
	sparkle_layer.draw.connect(_draw_sparkles)

func _process(delta: float) -> void:
	elapsed += delta
	sparkle_layer.queue_redraw()

func _draw_sparkles() -> void:
	var points := [Vector2(90,474), Vector2(630,491), Vector2(156,716), Vector2(576,682), Vector2(350,839), Vector2(666,975), Vector2(62,939)]
	for i in range(points.size()):
		var a: float = 0.20 + 0.48 * pow(maxf(0.0, sin(elapsed * 2.6 + i * 1.7)), 2.0)
		var p: Vector2 = points[i] + Vector2(0, -4.0 * sin(elapsed * 1.3 + i))
		var s: float = 5.0 + a * 5.0
		var c := Color(1.0,0.98,0.78,a)
		sparkle_layer.draw_line(p - Vector2(s,0),p + Vector2(s,0),c,2.5,true)
		sparkle_layer.draw_line(p - Vector2(0,s),p + Vector2(0,s),c,2.5,true)
