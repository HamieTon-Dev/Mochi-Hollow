shader_type canvas_item;
render_mode unshaded;

// Reveal the already-loaded scene beneath this entire portrait texture.
// Liquid scallops move down the screen, stretching the illustration at the rim.
uniform float progress : hint_range(0.0, 1.0) = 0.0;

void fragment() {
	float x = UV.x;
	float wave = sin(x * 27.0 + 0.9) * 0.035
		+ sin(x * 11.0 - 0.8) * 0.058
		+ sin(x * 51.0 + 1.7) * 0.011;
	float edge = mix(-0.17, 1.18, progress) + wave;
	float distance_to_edge = UV.y - edge;
	float rim = exp(-abs(distance_to_edge) * 70.0);
	vec2 sample_uv = UV;
	sample_uv.y = clamp(UV.y - rim * 0.025, 0.0, 1.0);
	vec4 src = texture(TEXTURE, sample_uv);
	float mask = smoothstep(-0.004, 0.013, distance_to_edge);
	float glaze = rim * 0.44 * smoothstep(0.0, 0.011, distance_to_edge);
	vec3 cream = vec3(1.0, 0.95, 0.79);
	COLOR = vec4(mix(src.rgb, cream, glaze), src.a * mask);
}
