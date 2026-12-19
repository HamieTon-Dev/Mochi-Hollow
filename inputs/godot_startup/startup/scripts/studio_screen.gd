extends Control
const UI = preload("res://startup/scripts/intro_ui.gd")
var elapsed := 0.0
var mark: Control
var word: Label
var cursor: ColorRect

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	UI.rect(self, Color("#111822"), Rect2(0,0,720,1280))
	# A restrained studio signature: terminal-inspired emblem, not a third-party logo.
	mark = Control.new()
	mark.position = Vector2(270, 414)
	mark.size = Vector2(180,180)
	mark.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(mark)
	mark.draw.connect(_draw_mark)
	word = UI.label_at(self, "HamieTon.dev", UI.MONO, 56, Color("#eaf8f2"), Rect2(25, 625, 670, 86))
	UI.label_at(self, "P R E S E N T S", UI.NUNITO, 18, Color("#91b7ad"), Rect2(0, 727, 720, 42))
	cursor = UI.rect(self, Color("#83d9b5"), Rect2(337, 795, 46, 4))

func _draw_mark() -> void:
	mark.draw_style_box(UI.rounded(Color("#192932"), Color("#35574f"), 44, 3), Rect2(0,0,180,180))
	mark.draw_polyline(PackedVector2Array([Vector2(47,61),Vector2(83,90),Vector2(47,119)]), Color("#9be7c2"), 11, true)
	mark.draw_line(Vector2(101,119),Vector2(139,119),Color("#f4cc82"),11,true)
	mark.draw_circle(Vector2(139,45),5,Color("#f4cc82"),true,-1,true)

func _process(delta: float) -> void:
	elapsed += delta
	if is_instance_valid(cursor):
		cursor.modulate.a = 0.65 + 0.35 * sin(elapsed * 5.0)
