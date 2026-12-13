from app.prompts import (
    SYSTEM_PROMPT_AR,
    SYSTEM_PROMPT_EN,
    SYSTEM_PROMPT_FR,
    build_system_prompt,
    detect_language,
)


def test_detect_language_defaults_to_french():
    assert detect_language(None) == "fr"
    assert detect_language("   ") == "fr"
    assert detect_language("Bonjour, comment allez-vous ?") == "fr"


def test_detect_language_uses_french_accents():
    assert detect_language("Présente-moi les animaux") == "fr"


def test_detect_language_detects_english():
    assert detect_language("Hello, can you help me?") == "en"


def test_detect_language_detects_arabic():
    assert detect_language("مرحبا، عرّف بنفسك") == "ar"


def test_build_system_prompt_matches_detected_language():
    assert build_system_prompt("Bonjour") == SYSTEM_PROMPT_FR
    assert (
        build_system_prompt("Please introduce yourself")
        == SYSTEM_PROMPT_EN
    )
    assert build_system_prompt("مرحبا") == SYSTEM_PROMPT_AR


def test_existing_prompt_wording_is_preserved():
    assert SYSTEM_PROMPT_FR.startswith("Tu es Rafiq")
    assert "Réponds strictement en français" in SYSTEM_PROMPT_FR
    assert SYSTEM_PROMPT_EN.startswith("You are Rafiq")
    assert "Respond strictly in English" in SYSTEM_PROMPT_EN
    assert SYSTEM_PROMPT_AR.startswith("أنت رفيق")
    assert "أجب دائمًا باللغة العربية الفصحى فقط" in SYSTEM_PROMPT_AR
