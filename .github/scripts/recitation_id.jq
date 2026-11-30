# قائمة resources/recitations ← رقم التلاوة المطابقة لاسم القارئ وأسلوبه (أصغر رقم مطابق)، أو لا شيء
[ (.recitations // [])[]
  | ((.reciter_name // "") + " " + ((.translated_name // {}).name // "")) as $n
  | select($n | test($name; "i"))
  | select(((.style // "") + " " + $n) | test($style; "i"))
  | .id | numbers ] | sort | first // empty
