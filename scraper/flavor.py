"""Turn a shop's own product description (Japanese or English) into short taste tags.

Only tags are stored, never the shop's text, so the site shows short point-form notes in our own
words (EN / 繁中) plus a link to the official page.
"""

import re

# tag -> patterns (lower-cased text). Order = display order.
TASTE = [
    ("umami", r"umami|旨味|旨み|うま味|うまみ|savou?ry|出汁|だし"),
    ("sweet", r"sweet(?!ened)|甘味|甘み|甘い|甘さ|甘香"),
    ("mellow", r"mellow|smooth|mild|soft|gentle|まろやか|円やか|柔らか|やわらか|穏やか|口当たり"),
    ("rich", r"\brich\b|full[- ]bodied|deep (flavou?r|taste|umami)|\bbold\b|intense|濃厚|コク|こく|深み|ふくよか|重厚|しっかり"),
    ("light", r"light[- ]bodied|light (taste|flavou?r)|\bdelicate\b|軽やか|あっさり|清涼"),
    ("fresh", r"refreshing|fresh (taste|flavou?r|aroma|finish)|\bcrisp\b|爽やか|さわやか|清々し|清らか|すがすがし"),
    ("nutty", r"nutty|\bnuts?\b|ナッツ|香ばし|chestnut|栗|almond|cashew"),
    ("seaweed", r"seaweed|nori|marine|ocean|海苔|青のり|磯"),
    ("grassy", r"grass|vegetal|herb|spinach|green bean|spring vegetables|若葉|青葉|新緑|青々|草"),
    ("floral", r"floral|flower|blossom|華やか|花のよう|花の香"),
    ("creamy", r"cream|milky|velvet|buttery|クリーミー|とろり|とろみ"),
    ("roasted", r"roast(ed|y)? (flavou?r|aroma|note|taste)|toast|ほうじ|焙煎|焙じ|香ばし"),
    ("fruity", r"fruit|berry|フルーティ|果実"),
    ("cocoa", r"cocoa|chocolate|カカオ|ココア"),
    ("sesame", r"sesame|ごま|胡麻"),
    ("aromatic", r"aroma|fragran|香り高|香気|芳醇|覆い香"),
    ("lingering", r"linger|aftertaste|finish|余韻|後味"),
]
BITTER = r"bitter|astring|苦味|苦み|渋味|渋み|ほろ苦"
LOW_BITTER = (r"(no|little|less|low|minimal|hardly any|almost no|without|mild|gentle|subtle|slight)\s+(\w+\s+){0,2}"
              r"(bitter|astring)|(苦味|苦み|渋味|渋み)(は|が|も)?(ほとんど|少な|控えめ|ひかえめ|穏やか|無|なく|抑え)"
              r"|上品な渋|渋みの少な|苦味の少な|bitterness[- ]free")
USE = [
    ("koicha", r"koicha|thick tea|濃茶"),
    ("usucha", r"usucha|thin tea|薄茶|お薄"),
    ("latte", r"latte|ラテ|with milk|milk tea|オレ"),
    ("cooking", r"cooking|baking|culinary|製菓|料理|加工用|食品用|お菓子作り|製パン"),
    ("cold", r"cold water|iced|冷用|水出し|冷たい"),
    ("daily", r"every ?day|daily|日々|普段|毎日|気軽"),
    ("ceremony", r"ceremon|茶会|お点前|茶道|御好"),
]


# colour and production words that look like taste words ("deep green", "bright colour", 火入れ firing, 焙炉 drying)
NOT_TASTE = (r"(bright|deep|vivid|vibrant|brilliant|rich|dark|light)\s+(jade\s+|emerald\s+|vivid\s+)?(green|colou?r|hue)"
             r"|鮮やかな(緑|色|翠)|色鮮やか|深い(緑|色)|濃い(緑|色)|濃緑|緑色|火入れ|焙炉|仕上げ焙")
# opposite pairs: keep the one the description mentions more; on a tie keep neither
OPPOSITES = [("rich", "light"), ("fresh", "roasted")]
MAX_FLAVOUR = 4


def taste(text):
    t = (text or "").lower()
    if not t.strip():
        return {}
    t = re.sub(NOT_TASTE, " ", t)
    score = {k: len(re.findall(p, t)) for k, p in TASTE}
    for a, b in OPPOSITES:
        if score[a] and score[b]:
            if score[a] > score[b]:
                score[b] = 0
            elif score[b] > score[a]:
                score[a] = 0
            else:
                score[a] = score[b] = 0
    order = [k for k, _ in TASTE]
    flavour = [k for k in order if score[k] and k != "aromatic"]
    flavour = sorted(sorted(flavour, key=lambda k: -score[k])[:MAX_FLAVOUR], key=order.index)   # top 4, display order
    tags = flavour + (["aromatic"] if score["aromatic"] else [])
    if re.search(LOW_BITTER, t):
        tags.append("bitter_low")
    elif re.search(BITTER, t):
        tags.append("bitter")
    uses = [k for k, p in USE if re.search(p, t)]
    return {"tags": tags, "use": uses} if (tags or uses) else {}


def clean_text(html_or_text):
    """Strip HTML and drop how-to-brew / storage / spec boilerplate that would add false tags."""
    t = re.sub(r"<[^>]+>", " ", html_or_text or "")
    t = re.sub(r"\s+", " ", t)
    # Ippodo-style sections: keep only the "How does it taste?" part
    m = re.search(r"how does it taste\??", t, re.I)
    if m:
        t = t[m.end():]
    # drop purchase-limit notices before the description
    t = re.sub(r"(You can purchase up to|We are currently limiting|Purchase limits)[^.]*\.", " ", t, flags=re.I)
    for cut in ("点て方", "保存方法", "How to prepare", "How to make", "Storage", "賞味期限", "原材料", "Ingredients",
                "仕様", "お召し上がり方", "Shipping", "配送", "How/when to enjoy", "How / when to enjoy",
                "Pairs well", "pairs well", "Goes well with", "goes well with", "Recommended pairing", "相性",
                "と一緒に", "Recommended sweets", "おすすめのお菓子"):
        i = t.find(cut)
        if i > 40:
            t = t[:i]
    return t[:2500]
