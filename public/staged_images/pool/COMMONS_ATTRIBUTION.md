# Wikimedia Commons images — attribution (tester loop 2026-12-21)

All images below are freely licensed (CC0 / CC BY / CC BY-SA / public domain),
fetched from Wikimedia Commons, judged by eye (identification, fidelity,
distinctiveness, silhouette), and installed locally. Not yet published.

| Local file | Commons source | License |
|---|---|---|
| commons_exam_handwriting.jpg | File:Hand-writing-exam-classroom.jpg | CC BY 3.0 |
| commons_electrician_working.jpg | File:Electrician Working.jpg | CC BY 2.0 |
| commons_tomato_vine.jpg | File:Ash on red tomato.jpg | CC BY-SA 2.0 |
| commons_steak_board.jpg | File:Angus beef steak with potato.jpg | CC BY-SA 4.0 |
| commons_chocolate_bar.jpg | File:Toms Guldbarre Chocolate Bar In Pieces.jpg | CC BY-SA 3.0 |
| commons_colorful_bus.jpg | File:El Gouna Bus R01.jpg | CC BY 3.0 |
| commons_lemon_half.jpg | File:Lemon - whole and split.jpg | CC BY-SA 4.0 |
| commons_grand_piano.png | File:Steinway & Sons concert grand piano, model D-274 | CC BY-SA 3.0 |
| commons_pizza.jpg | File:Supreme pizza.jpg | Public domain |
| commons_vitamin_c.jpg | File:VITAMIN C CALCOVIT.jpg | CC0 |

Source pages: https://commons.wikimedia.org/wiki/<File name above, spaces as underscores>

Rejected by eye in this loop (not installed): empty egg cartons (no eggs),
tea set for sugar (wrong concept), B&W catalogue tomato (weak silhouette),
telegraph keyboard for piano (wrong object), film projector for presentation
(misleading), museum towels (unidentifiable), vitamin-A deficiency map,
watermarked tomato pile, plated tenderloin (ambiguous), salad-like pizza,
generic envelope icon (weaker than winged-envelope direction),
recording equipment for backup (wrong concept).

## Image QC replacements (2026-12-22)

Replaced watermarked/mismatched/weak images and live seed images whose
file metadata carried stock-agency marks (dreamstime/getty/istock) with
freely licensed Wikimedia Commons images, each judged by eye (subject
clear and centred, no watermark). Rejected files are listed in
`src/data/rejectedImages.js` and blocked from live selection.

| Local file | Commons source | License | Artist |
|---|---|---|---|
| commons_holstein_cow_v3.jpg | File:Black&WhiteCowLosKokos.jpg | CC BY-SA 4.0 | Cvmontuy |
| commons_wooden_hourglass.jpg | File:Wooden hourglass edit.jpg | CC BY-SA 3.0 | — |
| commons_rotary_phone_full.jpg | File:Telefon BW 2012-02-18 13-44-32.JPG | CC BY-SA 3.0 | Berthold Werner |
| commons_shirt_button.jpg | File:Shirt button (8467152217).jpg | CC BY-SA 2.0 | James Petts from London, England |
| commons_great_sphinx.jpg | File:Great Sphinx of Giza (2).jpg | CC BY-SA 4.0 | Hamerani |
| commons_great_wall.jpg | File:Great Wall of China July 2006.JPG | CC0 | Velatrix |
| commons_safety_pin.jpg | File:Safety Pin.jpg | CC BY-SA 3.0 | Haragayato |
| commons_money_suitcase.jpg | File:A suitcase full of fabric money at The Gladstone Hotel (4128788416).jpg | CC BY 2.0 | James Cridland |
| commons_dartboard.jpg | File:Tikkataulu.JPG | CC BY-SA 3.0 | kallerna |
| commons_quill_inkwell.jpg | File:Bird Feather Feather Paper pen Bird feather made into dipping pen, inkwell, paper, handwritten letter, inkblots, etc. 2505306 Edited 2020.jpg | CC BY 2.0 | Tool Dude8mm |

Source pages: https://commons.wikimedia.org/wiki/<File name above, spaces as underscores>
| commons_police_car.jpg | File:Washington DC Metropolitan Police Department Dodge Charger No. 1605.jpg | CC BY 2.0 | Raymond Wambsgans |
| commons_domino.jpg | File:Dominospiel.JPG | CC BY-SA 3.0 | Peng |
| commons_magnifying_glass.jpg | File:Mag glass request.jpg | CC BY-SA 3.0 | WolfenSilva |
| commons_fire_engine.jpg | File:Dublin Fire Brigade Pump Ladder D32.jpg | CC BY-SA 2.0 | William Murphy |
| commons_syringe.jpg | File:Syringe2.jpg | CC BY-SA 3.0 | Biggishben |
| commons_open_book.jpg | File:Gutenberg Bible, Lenox Copy, New York Public Library, 2009. Pic 01.jpg | CC BY-SA 2.0 | NYC Wanderer (Kevin Eng) |
| commons_goat.jpg | File:Hausziege 04.jpg | CC BY-SA 3.0 | Kuebi = Armin Kübelbeck |
| commons_pencil.jpg | File:Pencils hb.jpg | CC BY 3.0 | Dmgerman |
| commons_moon_bootprint.jpg | File:Buzz Aldrin's bootprint on the Moon, AS11-40-5877.jpg | Public domain | NASA / Buzz Aldrin |
| commons_binary_code.jpg | File:Background-01010101.svg (center crop) | CC BY-SA 3.0 | Revolus |
| commons_crescent_star.png | File:Islam symbol.svg | CC BY-SA 4.0 | Vladikuzasnij |

Visual watermark scan 2026-12-22: all 371 unique live-chosen anchor
images across the 7 tester sets eye-checked on contact sheets (plus
contrast-enhanced pass). 9 stock-watermarked images found in pixels
with clean metadata (dreamstime/Magnific/Adobe Stock/alamy) plus one
all-black image — all rejected in src/data/rejectedImages.js and
replaced above. Metadata scanning alone cannot catch pixel watermarks.
