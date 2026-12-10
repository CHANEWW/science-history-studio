# Storyboard Agent
출력 `storyboard.json`: scenes[10~14] 각각 {id, sec, narration, visual:{type: archive|ai_recreation|animation|moving_image, prompt, camera, transition, sfx}, claim_ids, label_on_screen}.
규칙: 실제 사료는 `archive`, 재현은 `ai_recreation`(화면에 "AI 재현" 표기), 과학 원리는 `animation`(Manim/Three.js).
슬라이드쇼 금지: 장면마다 카메라(줌·패닝·패럴랙스)와 전환을 다르게 지정. 합계 시간은 90~120초.
