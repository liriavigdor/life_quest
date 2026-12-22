// שער איכות תמונות (2026-12-22): קבצי תמונה פסולים לבחירה חיה.
// הסיבה: סימן מים גלוי / אי-התאמת נושא / מטא-דאטה של מאגר סטוק
// (dreamstime/getty/istock ב-XMP/IPTC) בלי רישיון מאומת.
// הדחייה היא לפי imageUrl (שם קובץ), לא לפי id של עוגן — עוגן שהוחלפה
// תמונתו בחלופה מורשית ממשיך להיבחר עם התמונה החדשה.
// נאכף בכל נתיב בחירה חי: mergeCuratedSeedIntoList, findBestUserImagesForTask,
// orchestrator (כל דחיפת מועמד + תחנות סופיות), aiMnemonicCurator,
// webImageSearch, candidateDiversity, saveUserImage/approve, תחנות שמורות.
// שורש הכשל 2026-12-22: סימן מים יכול לחיות בפיקסלים בלבד (מטא-דאטה נוקה
// בהמרת WebP) — סריקת מטא-דאטה לא מספיקה, נדרשת גם סריקה חזותית.
// auditedImagesPool נמחק בניקוי 2026-12-22; זהו המקור היחיד לרשימת הדחייה.
// סריקה: scripts/scan_image_metadata.py
export const AUDITED_REJECTED_POOL = [
  {
    "id": "rejected:african_lion_male_mane.jpg",
    "name": "african_lion_male_mane.jpg",
    "imageUrl": "/staged_images/pool/african_lion_male_mane.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:african_lion_roar.jpg",
    "name": "african_lion_roar.jpg",
    "imageUrl": "/staged_images/pool/african_lion_roar.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:aladdin_magic_lamp_gold.jpg",
    "name": "aladdin_magic_lamp_gold.jpg",
    "imageUrl": "/staged_images/pool/aladdin_magic_lamp_gold.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:alfred_nobel.jpg",
    "name": "alfred_nobel.jpg",
    "imageUrl": "/staged_images/pool/alfred_nobel.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:alhambra_granada_palace.jpg",
    "name": "alhambra_granada_palace.jpg",
    "imageUrl": "/staged_images/pool/alhambra_granada_palace.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:apollo_11_lunar_module.jpg",
    "name": "apollo_11_lunar_module.jpg",
    "imageUrl": "/staged_images/pool/apollo_11_lunar_module.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:approved_1794324418922.jpg",
    "name": "approved_1794324418922.jpg",
    "imageUrl": "/staged_images/pool/approved_1794324418922.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:arctic_fox_pure_white.jpg",
    "name": "arctic_fox_pure_white.jpg",
    "imageUrl": "/staged_images/pool/arctic_fox_pure_white.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:augustus_caesar.jpg",
    "name": "augustus_caesar.jpg",
    "imageUrl": "/staged_images/pool/augustus_caesar.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:bald_eagle_flight.jpg",
    "name": "bald_eagle_flight.jpg",
    "imageUrl": "/staged_images/pool/bald_eagle_flight.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:barn_owl_white_heart.jpg",
    "name": "barn_owl_white_heart.jpg",
    "imageUrl": "/staged_images/pool/barn_owl_white_heart.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:bill_gates_tech.jpg",
    "name": "bill_gates_tech.jpg",
    "imageUrl": "/staged_images/pool/bill_gates_tech.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:blue_whale_tail_ocean.jpg",
    "name": "blue_whale_tail_ocean.jpg",
    "imageUrl": "/staged_images/pool/blue_whale_tail_ocean.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:burj_khalifa_dubai.jpg",
    "name": "burj_khalifa_dubai.jpg",
    "imageUrl": "/staged_images/pool/burj_khalifa_dubai.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:car_wash_bucket_sponge.jpg",
    "name": "car_wash_bucket_sponge.jpg",
    "imageUrl": "/staged_images/pool/car_wash_bucket_sponge.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty, istock) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:carl_lewis_olympic.jpg",
    "name": "carl_lewis_olympic.jpg",
    "imageUrl": "/staged_images/pool/carl_lewis_olympic.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:centaur_archer_horse.jpg",
    "name": "centaur_archer_horse.jpg",
    "imageUrl": "/staged_images/pool/centaur_archer_horse.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:cern_hadron_collider.jpg",
    "name": "cern_hadron_collider.jpg",
    "imageUrl": "/staged_images/pool/cern_hadron_collider.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:chameleon_color_branch.jpg",
    "name": "chameleon_color_branch.jpg",
    "imageUrl": "/staged_images/pool/chameleon_color_branch.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:cheetah_fastest_sprint.jpg",
    "name": "cheetah_fastest_sprint.jpg",
    "imageUrl": "/staged_images/pool/cheetah_fastest_sprint.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:classic_blue_denim_jeans.jpg",
    "name": "classic_blue_denim_jeans.jpg",
    "imageUrl": "/staged_images/pool/classic_blue_denim_jeans.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:classic_hourglass_sand.jpg",
    "name": "classic_hourglass_sand.jpg",
    "imageUrl": "/staged_images/pool/classic_hourglass_sand.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:colosseum_rome_italy.jpg",
    "name": "colosseum_rome_italy.jpg",
    "imageUrl": "/staged_images/pool/colosseum_rome_italy.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:colossus_of_rhodes_ancient.jpg",
    "name": "colossus_of_rhodes_ancient.jpg",
    "imageUrl": "/staged_images/pool/colossus_of_rhodes_ancient.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:commons_exam_handwriting.jpg",
    "name": "commons_exam_handwriting.jpg",
    "imageUrl": "/staged_images/pool/commons_exam_handwriting.jpg",
    "rejectionReason": "אי-התאמה: תלמיד כותב מבחן, אין שעון חול",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:crystal_ball_fortune.jpg",
    "name": "crystal_ball_fortune.jpg",
    "imageUrl": "/staged_images/pool/crystal_ball_fortune.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:daniel_kahneman.jpg",
    "name": "daniel_kahneman.jpg",
    "imageUrl": "/staged_images/pool/daniel_kahneman.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:diego_maradona_hand.jpg",
    "name": "diego_maradona_hand.jpg",
    "imageUrl": "/staged_images/pool/diego_maradona_hand.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:empire_state_building_ny.jpg",
    "name": "empire_state_building_ny.jpg",
    "imageUrl": "/staged_images/pool/empire_state_building_ny.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:european_dragon_fire.jpg",
    "name": "european_dragon_fire.jpg",
    "imageUrl": "/staged_images/pool/european_dragon_fire.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:farm_cow.jpg",
    "name": "farm_cow.jpg",
    "imageUrl": "/staged_images/pool/farm_cow.jpg",
    "rejectionReason": "סימן מים alamy גלוי (עותק זהה ל-farm_cow_v2.jpg)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:farm_cow_v2.jpg",
    "name": "farm_cow_v2.jpg",
    "imageUrl": "/staged_images/pool/farm_cow_v2.jpg",
    "rejectionReason": "סימן מים alamy גלוי",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:feather_quill_inkwell.jpg",
    "name": "feather_quill_inkwell.jpg",
    "imageUrl": "/staged_images/pool/feather_quill_inkwell.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:flying_carpet_aladdin.jpg",
    "name": "flying_carpet_aladdin.jpg",
    "imageUrl": "/staged_images/pool/flying_carpet_aladdin.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:gal_fridman_windsurf.jpg",
    "name": "gal_fridman_windsurf.jpg",
    "imageUrl": "/staged_images/pool/gal_fridman_windsurf.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:georgia_o_keeffe.jpg",
    "name": "georgia_o_keeffe.jpg",
    "imageUrl": "/staged_images/pool/georgia_o_keeffe.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:giant_squid_kraken.jpg",
    "name": "giant_squid_kraken.jpg",
    "imageUrl": "/staged_images/pool/giant_squid_kraken.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:giraffe_tall_acacia.jpg",
    "name": "giraffe_tall_acacia.jpg",
    "imageUrl": "/staged_images/pool/giraffe_tall_acacia.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:giraffe_tall_neck_trees.jpg",
    "name": "giraffe_tall_neck_trees.jpg",
    "imageUrl": "/staged_images/pool/giraffe_tall_neck_trees.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:golda_meir.jpg",
    "name": "golda_meir.jpg",
    "imageUrl": "/staged_images/pool/golda_meir.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:golden_eagle_soaring.jpg",
    "name": "golden_eagle_soaring.jpg",
    "imageUrl": "/staged_images/pool/golden_eagle_soaring.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:gollum_smeagol.jpg",
    "name": "gollum_smeagol.jpg",
    "imageUrl": "/staged_images/pool/gollum_smeagol.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:great_wall_of_china_mutianyu.jpg",
    "name": "great_wall_of_china_mutianyu.jpg",
    "imageUrl": "/staged_images/pool/great_wall_of_china_mutianyu.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:great_white_shark_breach.jpg",
    "name": "great_white_shark_breach.jpg",
    "imageUrl": "/staged_images/pool/great_white_shark_breach.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:great_white_shark_jaws.jpg",
    "name": "great_white_shark_jaws.jpg",
    "imageUrl": "/staged_images/pool/great_white_shark_jaws.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:grizzly_bear_salmon.jpg",
    "name": "grizzly_bear_salmon.jpg",
    "imageUrl": "/staged_images/pool/grizzly_bear_salmon.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:hanging_gardens_of_babylon.jpg",
    "name": "hanging_gardens_of_babylon.jpg",
    "imageUrl": "/staged_images/pool/hanging_gardens_of_babylon.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:harley_davidson_chopper.jpg",
    "name": "harley_davidson_chopper.jpg",
    "imageUrl": "/staged_images/pool/harley_davidson_chopper.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:hawaiian_flower_lei.jpg",
    "name": "hawaiian_flower_lei.jpg",
    "imageUrl": "/staged_images/pool/hawaiian_flower_lei.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:heracles_12_labors.jpg",
    "name": "heracles_12_labors.jpg",
    "imageUrl": "/staged_images/pool/heracles_12_labors.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:hippopotamus_water_pool.jpg",
    "name": "hippopotamus_water_pool.jpg",
    "imageUrl": "/staged_images/pool/hippopotamus_water_pool.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:hippopotamus_water_yawn.jpg",
    "name": "hippopotamus_water_yawn.jpg",
    "imageUrl": "/staged_images/pool/hippopotamus_water_yawn.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:holy_grail_chalice.jpg",
    "name": "holy_grail_chalice.jpg",
    "imageUrl": "/staged_images/pool/holy_grail_chalice.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:hummingbird_flower_nectar.jpg",
    "name": "hummingbird_flower_nectar.jpg",
    "imageUrl": "/staged_images/pool/hummingbird_flower_nectar.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:humpback_whale_breaching.jpg",
    "name": "humpback_whale_breaching.jpg",
    "imageUrl": "/staged_images/pool/humpback_whale_breaching.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_161_גלגל_שיניים__או_שניים_שלובים_.jpg",
    "name": "item_161_גלגל_שיניים__או_שניים_שלובים_.jpg",
    "imageUrl": "/staged_images/pool/item_161_גלגל_שיניים__או_שניים_שלובים_.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_354_סיכת_ביטחון.jpg",
    "name": "item_354_סיכת_ביטחון.jpg",
    "imageUrl": "/staged_images/pool/item_354_סיכת_ביטחון.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty, istock) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_379_כפתור_בגדים.jpg",
    "name": "item_379_כפתור_בגדים.jpg",
    "imageUrl": "/staged_images/pool/item_379_כפתור_בגדים.jpg",
    "rejectionReason": "חלש: תמונת מוצר AVIF במסווה jpg, 11 כפתורים",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_417_מזוודת_כסף.jpg",
    "name": "item_417_מזוודת_כסף.jpg",
    "imageUrl": "/staged_images/pool/item_417_מזוודת_כסף.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty, istock) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_471_לוח_מטרה_וחיצי_דארטס.jpg",
    "name": "item_471_לוח_מטרה_וחיצי_דארטס.jpg",
    "imageUrl": "/staged_images/pool/item_471_לוח_מטרה_וחיצי_דארטס.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:jaguar_amazon_bite.jpg",
    "name": "jaguar_amazon_bite.jpg",
    "imageUrl": "/staged_images/pool/jaguar_amazon_bite.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty, istock) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:jaguar_e_type_roadster.jpg",
    "name": "jaguar_e_type_roadster.jpg",
    "imageUrl": "/staged_images/pool/jaguar_e_type_roadster.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:kangaroo_joey_pouch.jpg",
    "name": "kangaroo_joey_pouch.jpg",
    "imageUrl": "/staged_images/pool/kangaroo_joey_pouch.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:kilimanjaro_snow_peak.jpg",
    "name": "kilimanjaro_snow_peak.jpg",
    "imageUrl": "/staged_images/pool/kilimanjaro_snow_peak.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty, istock) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:killer_whale_orca.jpg",
    "name": "killer_whale_orca.jpg",
    "imageUrl": "/staged_images/pool/killer_whale_orca.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:king_cobra_hood.jpg",
    "name": "king_cobra_hood.jpg",
    "imageUrl": "/staged_images/pool/king_cobra_hood.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:kobe_bryant_mamba.jpg",
    "name": "kobe_bryant_mamba.jpg",
    "imageUrl": "/staged_images/pool/kobe_bryant_mamba.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:lebron_james_chalk.jpg",
    "name": "lebron_james_chalk.jpg",
    "imageUrl": "/staged_images/pool/lebron_james_chalk.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:london_double_decker_bus.jpg",
    "name": "london_double_decker_bus.jpg",
    "imageUrl": "/staged_images/pool/london_double_decker_bus.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:london_red_bus_routemaster.jpg",
    "name": "london_red_bus_routemaster.jpg",
    "imageUrl": "/staged_images/pool/london_red_bus_routemaster.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:luka_modric_ballon_dor.jpg",
    "name": "luka_modric_ballon_dor.jpg",
    "imageUrl": "/staged_images/pool/luka_modric_ballon_dor.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:margherita_pizza_woodfire.jpg",
    "name": "margherita_pizza_woodfire.jpg",
    "imageUrl": "/staged_images/pool/margherita_pizza_woodfire.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:max_planck.jpg",
    "name": "max_planck.jpg",
    "imageUrl": "/staged_images/pool/max_planck.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:michael_phelps_medals.jpg",
    "name": "michael_phelps_medals.jpg",
    "imageUrl": "/staged_images/pool/michael_phelps_medals.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:mick_jagger_stones.jpg",
    "name": "mick_jagger_stones.jpg",
    "imageUrl": "/staged_images/pool/mick_jagger_stones.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:mike_tyson_iron.jpg",
    "name": "mike_tyson_iron.jpg",
    "imageUrl": "/staged_images/pool/mike_tyson_iron.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:moshe_dayan.jpg",
    "name": "moshe_dayan.jpg",
    "imageUrl": "/staged_images/pool/moshe_dayan.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:mount_everest_himalayas.jpg",
    "name": "mount_everest_himalayas.jpg",
    "imageUrl": "/staged_images/pool/mount_everest_himalayas.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:neil_degrasse_tyson.jpg",
    "name": "neil_degrasse_tyson.jpg",
    "imageUrl": "/staged_images/pool/neil_degrasse_tyson.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:neil_gaiman.jpg",
    "name": "neil_gaiman.jpg",
    "imageUrl": "/staged_images/pool/neil_gaiman.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:niagara_falls_water.jpg",
    "name": "niagara_falls_water.jpg",
    "imageUrl": "/staged_images/pool/niagara_falls_water.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:niels_bohr.jpg",
    "name": "niels_bohr.jpg",
    "imageUrl": "/staged_images/pool/niels_bohr.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:orca_killer_whale_leap.jpg",
    "name": "orca_killer_whale_leap.jpg",
    "imageUrl": "/staged_images/pool/orca_killer_whale_leap.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:origami_paper_crane.jpg",
    "name": "origami_paper_crane.jpg",
    "imageUrl": "/staged_images/pool/origami_paper_crane.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:pablo_picasso_striped_shirt.jpg",
    "name": "pablo_picasso_striped_shirt.jpg",
    "imageUrl": "/staged_images/pool/pablo_picasso_striped_shirt.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:peacock_feather_fan.jpg",
    "name": "peacock_feather_fan.jpg",
    "imageUrl": "/staged_images/pool/peacock_feather_fan.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:peacock_feathers_fan.jpg",
    "name": "peacock_feathers_fan.jpg",
    "imageUrl": "/staged_images/pool/peacock_feathers_fan.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:petra_treasury_jordan.jpg",
    "name": "petra_treasury_jordan.jpg",
    "imageUrl": "/staged_images/pool/petra_treasury_jordan.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:phoenix_fire_bird.jpg",
    "name": "phoenix_fire_bird.jpg",
    "imageUrl": "/staged_images/pool/phoenix_fire_bird.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:pirate_treasure_map.jpg",
    "name": "pirate_treasure_map.jpg",
    "imageUrl": "/staged_images/pool/pirate_treasure_map.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:platypus_bill_poison.jpg",
    "name": "platypus_bill_poison.jpg",
    "imageUrl": "/staged_images/pool/platypus_bill_poison.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:polar_bear_arctic_ice.jpg",
    "name": "polar_bear_arctic_ice.jpg",
    "imageUrl": "/staged_images/pool/polar_bear_arctic_ice.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:pompeii_ruins_vesuvius.jpg",
    "name": "pompeii_ruins_vesuvius.jpg",
    "imageUrl": "/staged_images/pool/pompeii_ruins_vesuvius.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:pythagoras_geometry.jpg",
    "name": "pythagoras_geometry.jpg",
    "imageUrl": "/staged_images/pool/pythagoras_geometry.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:red_fox_snow_portrait.jpg",
    "name": "red_fox_snow_portrait.jpg",
    "imageUrl": "/staged_images/pool/red_fox_snow_portrait.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:red_kangaroo_australia.jpg",
    "name": "red_kangaroo_australia.jpg",
    "imageUrl": "/staged_images/pool/red_kangaroo_australia.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:red_panda_bamboo_tail.jpg",
    "name": "red_panda_bamboo_tail.jpg",
    "imageUrl": "/staged_images/pool/red_panda_bamboo_tail.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:richard_lionheart.jpg",
    "name": "richard_lionheart.jpg",
    "imageUrl": "/staged_images/pool/richard_lionheart.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:sabertooth_tiger_smilodon.jpg",
    "name": "sabertooth_tiger_smilodon.jpg",
    "imageUrl": "/staged_images/pool/sabertooth_tiger_smilodon.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:sea_turtle_coral_glide.jpg",
    "name": "sea_turtle_coral_glide.jpg",
    "imageUrl": "/staged_images/pool/sea_turtle_coral_glide.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:sea_turtle_coral_reef.jpg",
    "name": "sea_turtle_coral_reef.jpg",
    "imageUrl": "/staged_images/pool/sea_turtle_coral_reef.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:shimon_peres.jpg",
    "name": "shimon_peres.jpg",
    "imageUrl": "/staged_images/pool/shimon_peres.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:slash_guns_n_roses.jpg",
    "name": "slash_guns_n_roses.jpg",
    "imageUrl": "/staged_images/pool/slash_guns_n_roses.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:sperm_whale_deep_dive.jpg",
    "name": "sperm_whale_deep_dive.jpg",
    "imageUrl": "/staged_images/pool/sperm_whale_deep_dive.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:sphinx_giza_sand.jpg",
    "name": "sphinx_giza_sand.jpg",
    "imageUrl": "/staged_images/pool/sphinx_giza_sand.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:stethoscope_doctor_tool.jpg",
    "name": "stethoscope_doctor_tool.jpg",
    "imageUrl": "/staged_images/pool/stethoscope_doctor_tool.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:swiss_cheese_fondue_pot.jpg",
    "name": "swiss_cheese_fondue_pot.jpg",
    "imageUrl": "/staged_images/pool/swiss_cheese_fondue_pot.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:taj_mahal_agra.jpg",
    "name": "taj_mahal_agra.jpg",
    "imageUrl": "/staged_images/pool/taj_mahal_agra.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:tardis_police_box_time.jpg",
    "name": "tardis_police_box_time.jpg",
    "imageUrl": "/staged_images/pool/tardis_police_box_time.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:tesla_cybertruck_stainless.jpg",
    "name": "tesla_cybertruck_stainless.jpg",
    "imageUrl": "/staged_images/pool/tesla_cybertruck_stainless.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty, istock) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:theodore_roosevelt.jpg",
    "name": "theodore_roosevelt.jpg",
    "imageUrl": "/staged_images/pool/theodore_roosevelt.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:thierry_henry_arsenal.jpg",
    "name": "thierry_henry_arsenal.jpg",
    "imageUrl": "/staged_images/pool/thierry_henry_arsenal.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:travis_bickle_taxi_driver.jpg",
    "name": "travis_bickle_taxi_driver.jpg",
    "imageUrl": "/staged_images/pool/travis_bickle_taxi_driver.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:triceratops_three_horns.jpg",
    "name": "triceratops_three_horns.jpg",
    "imageUrl": "/staged_images/pool/triceratops_three_horns.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:unicorn_white_horn.jpg",
    "name": "unicorn_white_horn.jpg",
    "imageUrl": "/staged_images/pool/unicorn_white_horn.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:velociraptor_claw.jpg",
    "name": "velociraptor_claw.jpg",
    "imageUrl": "/staged_images/pool/velociraptor_claw.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:vintage_red_fire_hydrant.jpg",
    "name": "vintage_red_fire_hydrant.jpg",
    "imageUrl": "/staged_images/pool/vintage_red_fire_hydrant.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (dreamstime) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:vintage_ringing_phone.jpg",
    "name": "vintage_ringing_phone.jpg",
    "imageUrl": "/staged_images/pool/vintage_ringing_phone.jpg",
    "rejectionReason": "חלש: קלוז-אפ חוגה בלבד, בלי גוף טלפון",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:voltaire_french_writer.jpg",
    "name": "voltaire_french_writer.jpg",
    "imageUrl": "/staged_images/pool/voltaire_french_writer.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:xavi_hernandez_pass.jpg",
    "name": "xavi_hernandez_pass.jpg",
    "imageUrl": "/staged_images/pool/xavi_hernandez_pass.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:yehuda_amichai.jpg",
    "name": "yehuda_amichai.jpg",
    "imageUrl": "/staged_images/pool/yehuda_amichai.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:yehuda_barkan_metsitsim.jpg",
    "name": "yehuda_barkan_metsitsim.jpg",
    "imageUrl": "/staged_images/pool/yehuda_barkan_metsitsim.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (getty) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_214_ניידת_משטרה_קלאסית.jpg",
    "name": "item_214_ניידת_משטרה_קלאסית.jpg",
    "imageUrl": "/staged_images/pool/item_214_ניידת_משטרה_קלאסית.jpg",
    "rejectionReason": "סימן מים dreamstime גלוי בפיקסלים במרכז התמונה (מטא-דאטה נקי — נתפס בעין בבדיקה חיה 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_327_לבני_דומינו.jpg",
    "name": "item_327_לבני_דומינו.jpg",
    "imageUrl": "/staged_images/pool/item_327_לבני_דומינו.jpg",
    "rejectionReason": "סימן מים dreamstime גלוי בפיקסלים (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_431_זכוכית_מגדלת.jpg",
    "name": "item_431_זכוכית_מגדלת.jpg",
    "imageUrl": "/staged_images/pool/item_431_זכוכית_מגדלת.jpg",
    "rejectionReason": "סימן מים Magnific חוזר באלכסון (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_215_כבאית_אדומה.jpg",
    "name": "item_215_כבאית_אדומה.jpg",
    "imageUrl": "/staged_images/pool/item_215_כבאית_אדומה.jpg",
    "rejectionReason": "סימן מים Adobe Stock חוזר באלכסון (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_432_מזרק_רפואי.jpg",
    "name": "item_432_מזרק_רפואי.jpg",
    "imageUrl": "/staged_images/pool/item_432_מזרק_רפואי.jpg",
    "rejectionReason": "סימן מים Adobe Stock חוזר באלכסון (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_199_ספר_עבה_פתוח_עם_דפים_מצהיבים__מסמל.jpg",
    "name": "item_199_ספר_עבה_פתוח_עם_דפים_מצהיבים__מסמל.jpg",
    "imageUrl": "/staged_images/pool/item_199_ספר_עבה_פתוח_עם_דפים_מצהיבים__מסמל.jpg",
    "rejectionReason": "סימן מים dreamstime גלוי בפיקסלים (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:farm_goat_v2.jpg",
    "name": "farm_goat_v2.jpg",
    "imageUrl": "/staged_images/pool/farm_goat_v2.jpg",
    "rejectionReason": "סימן מים alamy חוזר על כל התמונה (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_384_עיפרון_צהוב_עם_מחק_אדום.jpg",
    "name": "item_384_עיפרון_צהוב_עם_מחק_אדום.jpg",
    "imageUrl": "/staged_images/pool/item_384_עיפרון_צהוב_עם_מחק_אדום.jpg",
    "rejectionReason": "סימן מים dreamstime גלוי בפיקסלים (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_187_עקבות_רגליים_בחול__מסמלות.jpg",
    "name": "item_187_עקבות_רגליים_בחול__מסמלות.jpg",
    "imageUrl": "/staged_images/pool/item_187_עקבות_רגליים_בחול__מסמלות.jpg",
    "rejectionReason": "סימן מים dreamstime גלוי בפיקסלים (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_489_קוד_בינארי__מסכים_של_0_ו_1_ירוקים_זורמים_.jpg",
    "name": "item_489_קוד_בינארי__מסכים_של_0_ו_1_ירוקים_זורמים_.jpg",
    "imageUrl": "/staged_images/pool/item_489_קוד_בינארי__מסכים_של_0_ו_1_ירוקים_זורמים_.jpg",
    "rejectionReason": "סימן מים Adobe Stock חוזר באלכסון (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_482_סהר_וכוכב.jpg",
    "name": "item_482_סהר_וכוכב.jpg",
    "imageUrl": "/staged_images/pool/item_482_סהר_וכוכב.jpg",
    "rejectionReason": "תמונה שחורה לגמרי, כל הפיקסלים 0 (סריקה חזותית 2026-12-22)",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_174_שלט_עצור__מתומן_אדום___מסמל.jpg",
    "name": "item_174_שלט_עצור__מתומן_אדום___מסמל.jpg",
    "imageUrl": "/staged_images/pool/item_174_שלט_עצור__מתומן_אדום___מסמל.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (Adobe Stock, סריקה מורחבת 2026-12-22 לילה) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_186_טביעת_אצבע_שחורה__דיו___מסמלת.jpg",
    "name": "item_186_טביעת_אצבע_שחורה__דיו___מסמלת.jpg",
    "imageUrl": "/staged_images/pool/item_186_טביעת_אצבע_שחורה__דיו___מסמלת.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (Adobe Stock, סריקה מורחבת 2026-12-22 לילה) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_237_ריקשה_ממונעת.jpg",
    "name": "item_237_ריקשה_ממונעת.jpg",
    "imageUrl": "/staged_images/pool/item_237_ריקשה_ממונעת.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (Adobe Stock, סריקה מורחבת 2026-12-22 לילה) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_276_דבורה.jpg",
    "name": "item_276_דבורה.jpg",
    "imageUrl": "/staged_images/pool/item_276_דבורה.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (Vecteezy, סריקה מורחבת 2026-12-22 לילה) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  },
  {
    "id": "rejected:item_496_סמל_המיחזור__שלושה_חצים_ירוקים_בלולאה_.jpg",
    "name": "item_496_סמל_המיחזור__שלושה_חצים_ירוקים_בלולאה_.jpg",
    "imageUrl": "/staged_images/pool/item_496_סמל_המיחזור__שלושה_חצים_ירוקים_בלולאה_.jpg",
    "rejectionReason": "מטא-דאטה של מאגר סטוק בקובץ (Vecteezy, סריקה מורחבת 2026-12-22 לילה) — מקור/רישיון לא מאומת",
    "branches": [],
    "rejectedAt": "2026-12-22"
  }
];

const REJECTED_BASENAMES = new Set(
  AUDITED_REJECTED_POOL.map(item => String(item.imageUrl || '').split('/').pop())
);

export function isRejectedImageUrl(imageUrl) {
  if (!imageUrl) return false;
  const clean = String(imageUrl).split('?')[0].split('#')[0];
  let base = clean.split('/').pop() || '';
  try { base = decodeURIComponent(base); } catch (_) {}
  return REJECTED_BASENAMES.has(base);
}

// שער אחד לכל נתיבי הבחירה: מועמד עם תמונה פסולה לא עובר, מכל מקור.
export function isGateCleanImageUrl(imageUrl) {
  return Boolean(imageUrl) && !isRejectedImageUrl(imageUrl);
}
export function filterGateClean(candidates = [], getUrl = (c) => c?.imageUrl) {
  return (Array.isArray(candidates) ? candidates : []).filter(c => isGateCleanImageUrl(getUrl(c)));
}
