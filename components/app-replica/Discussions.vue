<script lang="ts">
// Replicates the app's Discussions: src/pages/opinions/Index.vue (/discussions, the feed),
// Detail.vue (/discussions/:id, a post and its comments) and New.vue (/discussions/new), with
// the components in src/components/opinions/. `detail` from useAppReplica() picks the view: a
// post id, 'new', or nothing for the feed.
// The rules are the app's: anyone can vote, one vote per identity (pressing your vote again
// takes it back); posting and commenting need a credential accepted by the topic's policy, so
// here the learner may write in Welding & fabrication, Business and Health & safety, and only
// read and vote in Renewable energy and Languages (a self-issued credential does not qualify).
// Feed sorts are the backend's: New by date, Top by score, Most discussed by live comments.
// Deliberate differences: the data is local (the seed below, shared with the reference harness);
// state lives at module scope so votes and comments survive leaving the screen; links, media
// uploads, video playback and legacy video discussions say() instead of acting.
interface Content { title: string; body: string; post_kind: 'text' | 'link' | 'video'; url: string | null; video_cid: string | null; thumbnail_cid: string | null }
interface Item { id: string; thread_id: string; parent_id: string | null; subject_field_id: string; author_did: string; content: Content | null; body: string; created_at: number; edited: boolean; deleted: boolean; score: number; my_vote: number; comment_count: number; reported: boolean; credential_proof_ids: string[] }
type Action = { kind: 'vote'; value: number } | { kind: 'comment' | 'edit_comment'; body: string } | { kind: 'delete' } | { kind: 'report'; reason: string } | { kind: 'edit_post'; content: Content }

const SEED = {
  fields: [{"id":"field-welding","name":"Welding & fabrication","icon_emoji":"🔥"},{"id":"field-energy","name":"Renewable energy","icon_emoji":"☀️"},{"id":"field-business","name":"Business","icon_emoji":"💼"},{"id":"field-languages","name":"Languages","icon_emoji":"🗣️"},{"id":"field-safety","name":"Health & safety","icon_emoji":"⛑️"}],
  access: {"actor_did":"did:key:z6MkMASi45ub7Qe4ZE36UT5G6cU4ud8Fhhe4deS4F3cw9KTA","eligible_fields":["field-welding","field-business","field-safety"],"governed_fields":["field-welding","field-energy","field-business","field-languages","field-safety"]},
  legacy: [{"id":"op-district-workshop","subject_field_id":"field-business","title":"Opening a fabrication workshop in a district town"}],
  items: [
    {"id":"d-inverter","thread_id":"d-inverter","parent_id":null,"subject_field_id":"field-energy","author_did":"did:key:z6Mkyc4GDJ3r7ZVc2qz5VMgZfZDmJVZbtXZGmayyHczDvV9T","content":{"title":"String inverter or microinverters for a 3 kW roof with one shaded corner?","body":"A customer has a tree on the west side that shades two panels after 3 pm. Microinverters cost more up front; optimizers on just those two panels might be enough. Has anyone measured the difference over a full year?","post_kind":"text","url":null,"video_cid":null,"thumbnail_cid":null},"body":"A customer has a tree on the west side that shades two panels after 3 pm. Microinverters cost more up front; optimizers on just those two panels might be enough. Has anyone measured the difference over a full year?","created_at":1796221200,"edited":false,"deleted":false,"score":0,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":["urn:uuid:21636369-8b52-4b4a-97b7-50923ceb3ffd"]},
    {"id":"d-root-pass","thread_id":"d-root-pass","parent_id":null,"subject_field_id":"field-welding","author_did":"did:key:z6Mkb8dLcukC7edhDQ7cn5d4gEYkbUrMWeWQLGsCmrG6dLaY","content":{"title":"What finally fixed my 6G root pass: keyhole size, not travel speed","body":"I spent three weeks chasing suck-back at the bottom of 6G coupons by slowing down. The fix was the keyhole. Keep it about one and a half times the wire diameter and let the puddle tell you when to move. At 5 and 7 o’clock I drop the amperage by 5 A instead of changing the angle.\n\nWhat I check before every root now:\n- 2.5 mm land, 3 mm gap, tacked at 10 and 2\n- grind each tack to a feather edge\n- restart on the grind, never on the crater\n\nI’d like to hear what works for people running E6010 roots under a 7018 cap.","post_kind":"text","url":null,"video_cid":null,"thumbnail_cid":null},"body":"I spent three weeks chasing suck-back at the bottom of 6G coupons by slowing down. The fix was the keyhole. Keep it about one and a half times the wire diameter and let the puddle tell you when to move. At 5 and 7 o’clock I drop the amperage by 5 A instead of changing the angle.\n\nWhat I check before every root now:\n- 2.5 mm land, 3 mm gap, tacked at 10 and 2\n- grind each tack to a feather edge\n- restart on the grind, never on the crater\n\nI’d like to hear what works for people running E6010 roots under a 7018 cap.","created_at":1796193600,"edited":false,"deleted":false,"score":24,"my_vote":1,"comment_count":6,"reported":false,"credential_proof_ids":["urn:uuid:795b929e-9a9a-40fd-aa7b-5bf55eb561a4"]},
    {"id":"c-rp-1","thread_id":"d-root-pass","parent_id":"d-root-pass","subject_field_id":"field-welding","author_did":"did:key:z6MkmLidkuVKnRyjP2WPBg8Y4ErK9pGSSxY6BVScJy9uUxcJ","content":null,"body":"Same experience. I was told for years to slow down at the bottom, and it only made the suck-back worse. A smaller keyhole and a slight push angle fixed it for me.","created_at":1796198700,"edited":false,"deleted":false,"score":8,"my_vote":1,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-rp-1a","thread_id":"d-root-pass","parent_id":"c-rp-1","subject_field_id":"field-welding","author_did":"did:key:z6Mkb8dLcukC7edhDQ7cn5d4gEYkbUrMWeWQLGsCmrG6dLaY","content":null,"body":"A push angle helps a lot at 6 o’clock. Past 4 o’clock I go back to a drag.","created_at":1796200200,"edited":false,"deleted":false,"score":4,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-rp-1b","thread_id":"d-root-pass","parent_id":"c-rp-1a","subject_field_id":"field-welding","author_did":"did:key:z6MkMASi45ub7Qe4ZE36UT5G6cU4ud8Fhhe4deS4F3cw9KTA","content":null,"body":"Trying this tomorrow on my practice coupons. I’ve been dropping the amperage but not changing the angle.","created_at":1796206320,"edited":true,"deleted":false,"score":2,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-rp-2","thread_id":"d-root-pass","parent_id":"d-root-pass","subject_field_id":"field-welding","author_did":"did:key:z6MknTPkyRFA6CAFjF1YveCHK1ATbQgdM9mwZgikp4Wzxrxk","content":null,"body":"Under a 7018 cap I keep the root about 2.5 mm thick after grinding. Thicker than that and the hot pass doesn’t burn out the slag lines.","created_at":1796202900,"edited":false,"deleted":false,"score":6,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-rp-3","thread_id":"d-root-pass","parent_id":"d-root-pass","subject_field_id":"field-welding","author_did":"did:key:z6MkPzWjeuzaTuyZ9bAaZ2xVrCf1rtACAXgo8c4MkaacXsr7","content":null,"body":"","created_at":1796204400,"edited":false,"deleted":true,"score":0,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-rp-3a","thread_id":"d-root-pass","parent_id":"c-rp-3","subject_field_id":"field-welding","author_did":"did:key:z6Mk8SVM5jGU5EjLs8zrAnijQAHy9WFp7SyYBjvFBnUZSNTD","content":null,"body":"If anyone has the WPS for this, please post it in the thread rather than by message, so the rest of us can see it too.","created_at":1796205480,"edited":false,"deleted":false,"score":1,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-rp-4","thread_id":"d-root-pass","parent_id":"d-root-pass","subject_field_id":"field-welding","author_did":"did:key:z6MkdYmM6J4tmCUz5J2h6tH6fwF5Hx8W1NcTJg93anG8BH4C","content":null,"body":"Do you tack at 10 and 2 even on 2 inch pipe? I find three tacks easier on small bore.","created_at":1796210400,"edited":false,"deleted":false,"score":3,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"d-shade-tool","thread_id":"d-shade-tool","parent_id":null,"subject_field_id":"field-energy","author_did":"did:key:z6MkyNoVKf58ZTBqNAYT3j5qcdsyuMNmPfYetW5v6JXmj54o","content":{"title":"An offline shading calculator that runs on a phone","body":"Useful for site surveys where there is no signal on the roof. Enter the latitude, stand where the array will go and trace the skyline with the camera. It gives you the hours of shade per month, which is what the customer actually asks about.","post_kind":"link","url":"https://shade-tools.example.org/sun-path","video_cid":null,"thumbnail_cid":null},"body":"Useful for site surveys where there is no signal on the roof. Enter the latitude, stand where the array will go and trace the skyline with the camera. It gives you the hours of shade per month, which is what the customer actually asks about.","created_at":1796103000,"edited":false,"deleted":false,"score":17,"my_vote":0,"comment_count":3,"reported":false,"credential_proof_ids":["urn:uuid:9b08923d-10c6-4fd9-94b2-b8fda02f34a6"]},
    {"id":"c-st-1","thread_id":"d-shade-tool","parent_id":"d-shade-tool","subject_field_id":"field-energy","author_did":"did:key:z6MkNhFgtsqwDtGuSptFDaYPo22sJXHDmfPVtoPQ6F7FXDNE","content":null,"body":"Works well. Calibrate the compass away from the steel roof sheets or the readings drift.","created_at":1796109000,"edited":false,"deleted":false,"score":9,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-st-2","thread_id":"d-shade-tool","parent_id":"d-shade-tool","subject_field_id":"field-energy","author_did":"did:key:z6MkXgzgv1XiPti6vj8RsnqDXyCUshN6toSWSp6oBB92AezW","content":null,"body":"Does it account for the seasonal sun angle or only the day you measure?","created_at":1796118300,"edited":false,"deleted":false,"score":2,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-st-2a","thread_id":"d-shade-tool","parent_id":"c-st-2","subject_field_id":"field-energy","author_did":"did:key:z6MkyNoVKf58ZTBqNAYT3j5qcdsyuMNmPfYetW5v6JXmj54o","content":null,"body":"The whole year. It projects the sun path for every month from your latitude.","created_at":1796119320,"edited":false,"deleted":false,"score":4,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"d-pricing","thread_id":"d-pricing","parent_id":null,"subject_field_id":"field-business","author_did":"did:key:z6MkMASi45ub7Qe4ZE36UT5G6cU4ud8Fhhe4deS4F3cw9KTA","content":{"title":"How I price a small rooftop solar job as a one-person workshop","body":"My first three installs lost money because I priced the panels and the inverter and forgot everything else. Now every quote has four lines: equipment at cost plus 12%, labor by the day, transport, and a fixed amount for the second visit that always happens. Customers trust the quote more when they can see the lines.\n\nIf you run a small workshop, what do you charge for the site survey? I still do it for free and I’m not sure I should.","post_kind":"text","url":null,"video_cid":null,"thumbnail_cid":null},"body":"My first three installs lost money because I priced the panels and the inverter and forgot everything else. Now every quote has four lines: equipment at cost plus 12%, labor by the day, transport, and a fixed amount for the second visit that always happens. Customers trust the quote more when they can see the lines.\n\nIf you run a small workshop, what do you charge for the site survey? I still do it for free and I’m not sure I should.","created_at":1796040600,"edited":true,"deleted":false,"score":9,"my_vote":0,"comment_count":3,"reported":false,"credential_proof_ids":["urn:uuid:781f9c58-d664-4fa9-a8a8-529f035efa25"]},
    {"id":"c-pr-1","thread_id":"d-pricing","parent_id":"d-pricing","subject_field_id":"field-business","author_did":"did:key:z6MkYWXXL6A7pNpHXvmBa2EaQAmb2qaLix6mwHaQBPrFbbrZ","content":null,"body":"Charge for the survey and take it off the price if they go ahead. People respect your time more.","created_at":1796047200,"edited":false,"deleted":false,"score":6,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-pr-1a","thread_id":"d-pricing","parent_id":"c-pr-1","subject_field_id":"field-business","author_did":"did:key:z6MkMASi45ub7Qe4ZE36UT5G6cU4ud8Fhhe4deS4F3cw9KTA","content":null,"body":"That’s a good middle ground. I’ll try it on the next two quotes.","created_at":1796052300,"edited":false,"deleted":false,"score":1,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-pr-2","thread_id":"d-pricing","parent_id":"d-pricing","subject_field_id":"field-business","author_did":"did:key:z6MkyNoVKf58ZTBqNAYT3j5qcdsyuMNmPfYetW5v6JXmj54o","content":null,"body":"Add a line for permits and the utility’s paperwork. It takes a full day in our district.","created_at":1796056800,"edited":false,"deleted":false,"score":4,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"d-bend-test","thread_id":"d-bend-test","parent_id":null,"subject_field_id":"field-welding","author_did":"did:key:z6MktcSSSS7XhS4D5EVB8Nf471dAb7Qg25xEgRAhHPfQX88w","content":{"title":"Guided bend test on a 6G coupon: watch where it cracks","body":"A short clip from our test bay. Two straps from the same coupon: the face bend passes, the root bend opens up at the 6 o’clock start. Slow it down at 1:40 and you can see the lack-of-fusion line before it tears.","post_kind":"video","url":null,"video_cid":"bafkr4ihkr2gwcafvhlbzcf3o6aqbxnaov5xwkoxpmkpkuvzq6c6wdrfp3e","thumbnail_cid":null},"body":"A short clip from our test bay. Two straps from the same coupon: the face bend passes, the root bend opens up at the 6 o’clock start. Slow it down at 1:40 and you can see the lack-of-fusion line before it tears.","created_at":1795927800,"edited":false,"deleted":false,"score":31,"my_vote":0,"comment_count":4,"reported":false,"credential_proof_ids":["urn:uuid:31162427-3bfd-4d33-8d00-38ec42650644"]},
    {"id":"c-bt-1","thread_id":"d-bend-test","parent_id":"d-bend-test","subject_field_id":"field-welding","author_did":"did:key:z6Mkyc4GDJ3r7ZVc2qz5VMgZfZDmJVZbtXZGmayyHczDvV9T","content":null,"body":"The lack-of-fusion line at 1:40 is very clear. Was it a cold restart?","created_at":1795933800,"edited":false,"deleted":false,"score":5,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-bt-1a","thread_id":"d-bend-test","parent_id":"c-bt-1","subject_field_id":"field-welding","author_did":"did:key:z6MktcSSSS7XhS4D5EVB8Nf471dAb7Qg25xEgRAhHPfQX88w","content":null,"body":"Yes. The welder restarted on the crater instead of grinding it out.","created_at":1795935900,"edited":false,"deleted":false,"score":7,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-bt-2","thread_id":"d-bend-test","parent_id":"d-bend-test","subject_field_id":"field-welding","author_did":"did:key:z6MkPM6oQ2NcWVn2RNagKZ58sFy76HJ3zrCJq9uUwkuHSAbZ","content":null,"body":"Could you post the face bend too? It helps to show apprentices a pass next to a fail.","created_at":1795944000,"edited":false,"deleted":false,"score":3,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-bt-3","thread_id":"d-bend-test","parent_id":"d-bend-test","subject_field_id":"field-welding","author_did":"did:key:z6MkMASi45ub7Qe4ZE36UT5G6cU4ud8Fhhe4deS4F3cw9KTA","content":null,"body":"Our batch had the same failure on its first test. Grinding the start back to clean metal fixed it.","created_at":1795959900,"edited":false,"deleted":false,"score":2,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"d-flash-burn","thread_id":"d-flash-burn","parent_id":null,"subject_field_id":"field-safety","author_did":"did:key:z6MkYWXXL6A7pNpHXvmBa2EaQAmb2qaLix6mwHaQBPrFbbrZ","content":{"title":"Arc eye: what our workshop keeps in the first-aid box","body":"After two apprentices got flash burns in one month we put together a small kit next to the booths: sterile saline, eye pads, a printed card with the steps and the number of the nearest eye clinic. The card matters most. Nobody remembers the steps when it hurts.","post_kind":"text","url":null,"video_cid":null,"thumbnail_cid":null},"body":"After two apprentices got flash burns in one month we put together a small kit next to the booths: sterile saline, eye pads, a printed card with the steps and the number of the nearest eye clinic. The card matters most. Nobody remembers the steps when it hurts.","created_at":1795853700,"edited":false,"deleted":false,"score":15,"my_vote":0,"comment_count":2,"reported":false,"credential_proof_ids":["urn:uuid:8a7d43b5-7863-4074-b797-0386fee29476"]},
    {"id":"c-fb-1","thread_id":"d-flash-burn","parent_id":"d-flash-burn","subject_field_id":"field-safety","author_did":"did:key:z6Mk8SVM5jGU5EjLs8zrAnijQAHy9WFp7SyYBjvFBnUZSNTD","content":null,"body":"Add a cold compress. It helps with the pain until someone can drive them to the clinic.","created_at":1795860000,"edited":false,"deleted":false,"score":5,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-fb-2","thread_id":"d-flash-burn","parent_id":"d-flash-burn","subject_field_id":"field-safety","author_did":"did:key:z6MkPzWjeuzaTuyZ9bAaZ2xVrCf1rtACAXgo8c4MkaacXsr7","content":null,"body":"We laminate the card and tape it inside each booth door as well.","created_at":1795869000,"edited":false,"deleted":false,"score":3,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"d-portfolio","thread_id":"d-portfolio","parent_id":null,"subject_field_id":"field-welding","author_did":"did:key:z6MkXgzgv1XiPti6vj8RsnqDXyCUshN6toSWSp6oBB92AezW","content":{"title":"A photo portfolio is worth more than a certificate","body":"Every shop I’ve worked in hired from photos of real joints and a test piece on the day. The certificate got me an interview once. Spend the fee on rod and practice coupons instead.","post_kind":"text","url":null,"video_cid":null,"thumbnail_cid":null},"body":"Every shop I’ve worked in hired from photos of real joints and a test piece on the day. The certificate got me an interview once. Spend the fee on rod and practice coupons instead.","created_at":1795773600,"edited":false,"deleted":false,"score":-3,"my_vote":-1,"comment_count":4,"reported":false,"credential_proof_ids":["urn:uuid:65aa9c82-79f2-48b0-8cb4-a0d7d6225675"]},
    {"id":"c-pf-1","thread_id":"d-portfolio","parent_id":"d-portfolio","subject_field_id":"field-welding","author_did":"did:key:z6MknTPkyRFA6CAFjF1YveCHK1ATbQgdM9mwZgikp4Wzxrxk","content":null,"body":"For structural work, maybe. Pressure and pipeline work needs the certification, and inspectors will ask for it.","created_at":1795779000,"edited":false,"deleted":false,"score":14,"my_vote":1,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-pf-1a","thread_id":"d-portfolio","parent_id":"c-pf-1","subject_field_id":"field-welding","author_did":"did:key:z6MkXgzgv1XiPti6vj8RsnqDXyCUshN6toSWSp6oBB92AezW","content":null,"body":"Fair. I’ve only worked in fabrication shops.","created_at":1795781400,"edited":false,"deleted":false,"score":3,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-pf-2","thread_id":"d-portfolio","parent_id":"d-portfolio","subject_field_id":"field-welding","author_did":"did:key:z6MktiAgufXjPAcc921toi7ap9UxDuxE2HEKZGqeMHbTv94p","content":null,"body":"Both. The portfolio gets you noticed and the certificate gets you on site.","created_at":1795784400,"edited":false,"deleted":false,"score":9,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-pf-3","thread_id":"d-portfolio","parent_id":"d-portfolio","subject_field_id":"field-welding","author_did":"did:key:z6MkdYmM6J4tmCUz5J2h6tH6fwF5Hx8W1NcTJg93anG8BH4C","content":null,"body":"Selling a used 200 A inverter welder, barely used. Message me for the price.","created_at":1795794300,"edited":false,"deleted":false,"score":-2,"my_vote":0,"comment_count":0,"reported":true,"credential_proof_ids":[]},
    {"id":"d-interview-english","thread_id":"d-interview-english","parent_id":null,"subject_field_id":"field-languages","author_did":"did:key:z6MktiAgufXjPAcc921toi7ap9UxDuxE2HEKZGqeMHbTv94p","content":{"title":"Phrases that got me through a welding job interview in English","body":"Practice saying your processes and positions out loud: “I’m qualified in SMAW and GTAW, all positions, on carbon steel pipe up to 8 inches.” Interviewers ask about safety first, so have one short story ready about a time you stopped work because something was unsafe.","post_kind":"text","url":null,"video_cid":null,"thumbnail_cid":null},"body":"Practice saying your processes and positions out loud: “I’m qualified in SMAW and GTAW, all positions, on carbon steel pipe up to 8 inches.” Interviewers ask about safety first, so have one short story ready about a time you stopped work because something was unsafe.","created_at":1795685400,"edited":false,"deleted":false,"score":12,"my_vote":1,"comment_count":2,"reported":false,"credential_proof_ids":["urn:uuid:3b5f3d86-268e-4c45-9c6b-f1e1a399f82a"]},
    {"id":"c-ie-1","thread_id":"d-interview-english","parent_id":"d-interview-english","subject_field_id":"field-languages","author_did":"did:key:z6MkmLidkuVKnRyjP2WPBg8Y4ErK9pGSSxY6BVScJy9uUxcJ","content":null,"body":"Also learn the names of your tools and the common defects in English. Undercut, porosity, slag inclusion: they come up in every practical test.","created_at":1795690800,"edited":false,"deleted":false,"score":6,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-ie-2","thread_id":"d-interview-english","parent_id":"d-interview-english","subject_field_id":"field-languages","author_did":"did:key:z6MktcSSSS7XhS4D5EVB8Nf471dAb7Qg25xEgRAhHPfQX88w","content":null,"body":"Ask them a question at the end about their safety training. It always goes down well.","created_at":1795702500,"edited":false,"deleted":false,"score":2,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"d-ledger","thread_id":"d-ledger","parent_id":null,"subject_field_id":"field-business","author_did":"did:key:z6MkNhFgtsqwDtGuSptFDaYPo22sJXHDmfPVtoPQ6F7FXDNE","content":{"title":"A one-page job ledger for small workshops","body":"A printable template: date, customer, materials, hours, paid, owed. It fits on one sheet per week and survives a dusty bench in a plastic sleeve. I copy the totals into a spreadsheet on Sundays.","post_kind":"link","url":"https://workshop-ledger.example.net/weekly-template","video_cid":null,"thumbnail_cid":null},"body":"A printable template: date, customer, materials, hours, paid, owed. It fits on one sheet per week and survives a dusty bench in a plastic sleeve. I copy the totals into a spreadsheet on Sundays.","created_at":1795592400,"edited":false,"deleted":false,"score":6,"my_vote":0,"comment_count":2,"reported":false,"credential_proof_ids":["urn:uuid:ed038db4-de38-4784-a6d0-b944a2863a7f"]},
    {"id":"c-lg-1","thread_id":"d-ledger","parent_id":"d-ledger","subject_field_id":"field-business","author_did":"did:key:z6Mkyc4GDJ3r7ZVc2qz5VMgZfZDmJVZbtXZGmayyHczDvV9T","content":null,"body":"Thanks, printing this for the shop. A column for the job photo number would help too.","created_at":1795597800,"edited":false,"deleted":false,"score":2,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
    {"id":"c-lg-2","thread_id":"d-ledger","parent_id":"d-ledger","subject_field_id":"field-business","author_did":"did:key:z6MkPM6oQ2NcWVn2RNagKZ58sFy76HJ3zrCJq9uUwkuHSAbZ","content":null,"body":"I use the same layout for my tailoring orders.","created_at":1795606500,"edited":false,"deleted":false,"score":1,"my_vote":0,"comment_count":0,"reported":false,"credential_proof_ids":[]},
  ] as Item[],
}
const state = reactive({ items: structuredClone(SEED.items) as Item[], next: 1 })
</script>

<script setup lang="ts">
const { go, detail, say } = useAppReplica()
const { fields, access, legacy } = SEED
const names = new Map(fields.map(f => [f.id, f.name]))

// ---- Feed (Index.vue) ----
const field = ref('')
const sort = ref('new')
const count = (id: string) => state.items.filter(c => c.thread_id === id && c.parent_id && !c.deleted).length
const threads = computed(() => state.items
  .filter(i => !i.parent_id && !i.deleted && (!field.value || i.subject_field_id === field.value))
  .map(i => ({ item: i, comments: count(i.id) }))
  .sort((a, b) => sort.value === 'top' ? b.item.score - a.item.score || b.item.created_at - a.item.created_at
    : sort.value === 'discussed' ? b.comments - a.comments || b.item.created_at - a.item.created_at
      : b.item.created_at - a.item.created_at))
const filteredLegacy = computed(() => legacy.filter(p => !field.value || p.subject_field_id === field.value))

function act(item: Item, action: Action, parent?: string) {
  if (action.kind === 'vote') { item.score += action.value - item.my_vote; item.my_vote = action.value }
  else if (action.kind === 'report') item.reported = true
  else if (action.kind === 'delete') { item.deleted = true; item.body = ''; item.content = null }
  else if (action.kind === 'edit_comment') { item.body = action.body; item.edited = true }
  else if (action.kind === 'edit_post') { item.content = action.content; item.body = action.content.body; item.edited = true }
  else if (action.kind === 'comment') {
    state.items.push({ id: `new-${state.next++}`, thread_id: item.thread_id, parent_id: parent ?? item.id, subject_field_id: item.subject_field_id, author_did: access.actor_did, content: null, body: action.body, created_at: Math.floor(Date.now() / 1000), edited: false, deleted: false, score: 0, my_vote: 0, comment_count: 0, reported: false, credential_proof_ids: [] })
  }
}

// ---- Post (Detail.vue) ----
const view = computed(() => detail.value === 'new' ? 'new' : detail.value ? 'post' : 'feed')
const rows = computed(() => state.items.filter(r => r.thread_id === detail.value))
const post = computed(() => rows.value.find(r => r.id === detail.value))
const eligible = computed(() => !!post.value && !post.value.deleted && access.eligible_fields.includes(post.value.subject_field_id))
const commentSort = ref('top')
const comments = computed(() => rows.value.filter(r => r.parent_id === post.value?.id).sort((a, b) => commentSort.value === 'top' ? b.score - a.score || a.created_at - b.created_at : a.created_at - b.created_at))
const editing = ref(false)
const comment = ref('')
const consent = ref(false)
watch(detail, () => { editing.value = false; comment.value = ''; consent.value = false; commentSort.value = 'top' })
function addComment() {
  if (post.value && comment.value.trim() && consent.value) { act(post.value, { kind: 'comment', body: comment.value.trim() }, post.value.id); comment.value = ''; consent.value = false }
}
function onAct(item: { id: string }, action: Action, parent?: string) {
  const target = state.items.find(i => i.id === item.id)
  if (target) act(target, action, parent)
}

// ---- Create a post (New.vue) ----
const postable = fields.filter(f => access.eligible_fields.includes(f.id))
const newField = ref(postable[0]?.id ?? '')
function publish(content: Content) {
  const id = `new-${state.next++}`
  state.items.push({ id, thread_id: id, parent_id: null, subject_field_id: newField.value, author_did: access.actor_did, content, body: content.body, created_at: Math.floor(Date.now() / 1000), edited: false, deleted: false, score: 0, my_vote: 0, comment_count: 0, reported: false, credential_proof_ids: ['urn:uuid:4f9c2e71-3a5d-4b8e-9c61-2d7e8f0a1b34'] })
  go('discussions', id)
}
</script>

<template>
  <div class="ar-disc">
    <!-- Feed -->
    <div v-if="view === 'feed'" class="feed">
      <header class="feed-head">
        <div><h1 class="h1">Discussions</h1><p class="intro">Ideas worth discussing. Perspectives backed by experience.</p></div>
        <button type="button" class="ard-btn ard-btn-sm" @click="go('discussions', 'new')">+ Create a post</button>
      </header>
      <div class="filters">
        <select v-model="field" aria-label="Topic" class="ard-select topic"><option value="">All topics</option><option v-for="f in fields" :key="f.id" :value="f.id">{{ f.icon_emoji }} {{ f.name }}</option></select>
        <select v-model="sort" aria-label="Sort by" class="ard-select sort"><option value="new">New</option><option value="top">Top</option><option value="discussed">Most discussed</option></select>
        <button type="button" class="ard-btn ard-btn-sm ard-btn-ghost refresh" aria-label="Refresh"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1" /></svg><span>Refresh</span></button>
      </div>
      <details class="gate">
        <summary>Experience earns a voice</summary>
        <p>Posting and commenting both require a credential accepted by the topic’s qualification policy. Your node checks the author’s proof before accepting a contribution.</p><p>Votes reflect community preferences. They do not increase credential reputation. One vote per identity; identities are not verified unique people.</p>
      </details>
      <div>
        <div v-if="threads.length" class="list">
          <article v-for="{ item, comments: n } in threads" :key="item.id" class="card">
            <AppReplicaDiscussionsMeta class="card-meta" :author="item.author_did" :created-at="item.created_at" :topic="names.get(item.subject_field_id)" />
            <a :href="`#discussion-${item.id}`" class="card-link" @click.prevent="go('discussions', item.id)">
              <div class="card-text"><h2 class="card-title">{{ item.content?.title }}</h2><p class="card-body">{{ item.body }}</p><p v-if="item.content?.url" class="card-url">{{ item.content.url }}</p></div>
              <AppReplicaDiscussionsThumb :kind="item.content?.post_kind" :topic="item.subject_field_id" />
            </a>
            <div class="card-bar"><AppReplicaDiscussionsVotes :score="item.score" :vote="item.my_vote" @vote="act(item, { kind: 'vote', value: $event })" /><a :href="`#discussion-${item.id}`" class="card-comments" @click.prevent="go('discussions', item.id)">{{ n }} comments</a><span class="qualified">Credential-qualified</span></div>
          </article>
        </div>
        <p v-else class="empty">No published threads in this topic yet. Start a discussion when you have a qualifying credential.</p>
        <article v-for="op in filteredLegacy" :key="op.id" class="legacy">
          <a :href="`#discussion-${op.id}`" class="legacy-link" @click.prevent="say('Original video discussions open in their own player in the app.')">
            <AppReplicaDiscussionsThumb kind="video" :topic="op.subject_field_id" />
            <div><p class="legacy-topic">{{ names.get(op.subject_field_id) }}</p><h2 class="legacy-title">{{ op.title }}</h2><p class="legacy-note">Original video discussion</p></div>
          </a>
        </article>
      </div>
    </div>

    <!-- Post -->
    <div v-else-if="view === 'post'" class="post-page">
      <a href="#discussions" class="back" @click.prevent="go('discussions')">← All discussions</a>
      <article v-if="post" class="post">
        <div class="post-main">
          <AppReplicaDiscussionsMeta :author="post.author_did" :created-at="post.created_at" :topic="names.get(post.subject_field_id)" :own="post.author_did === access.actor_did" :edited="post.edited" />
          <h1 class="post-title">{{ post.deleted ? '[Post deleted]' : post.content?.title }}</h1>
          <AppReplicaDiscussionsComposer v-if="editing && post.content" class="post-edit" :initial="post.content" @submit="act(post, { kind: 'edit_post', content: $event }); editing = false" @cancel="editing = false" />
          <template v-else-if="!post.deleted">
            <p class="post-body">{{ post.body }}</p>
            <a v-if="post.content?.url" :href="post.content.url" class="post-url" @click.prevent="say('Links open in your browser from the app.')">{{ post.content.url }} ↗</a>
            <div v-if="post.content?.video_cid" class="post-video"><AppReplicaDiscussionsVideo :title="post.content.title" /></div>
          </template>
          <div class="post-bar">
            <AppReplicaDiscussionsVotes v-if="!post.deleted" :score="post.score" :vote="post.my_vote" @vote="act(post, { kind: 'vote', value: $event })" />
            <span class="post-count">{{ count(post.id) }} comments</span>
            <AppReplicaDiscussionsActions class="end" :deleted="post.deleted" :reported="post.reported" :owner="post.author_did === access.actor_did" :can-edit="eligible" @edit="editing = true" @act="act(post, $event)" />
          </div>
          <details v-if="!post.deleted" class="post-proof"><summary>Qualification evidence</summary><p class="proof-body">At receipt, a credential for this author satisfied the topic’s pinned qualification policy. This qualifies the author to post; it does not endorse the content.</p><p v-for="id in post.credential_proof_ids" :key="id" class="proof-id">{{ id }}</p></details>
        </div>
        <section class="thread">
          <div class="thread-head"><h2 class="thread-title">Discussion <span>{{ count(post.id) }}</span></h2><select v-model="commentSort" aria-label="Sort by" class="ard-select thread-sort"><option value="top">Top</option><option value="old">Oldest first</option></select></div>
          <form v-if="eligible" class="join" @submit.prevent="addComment">
            <textarea v-model="comment" maxlength="10000" required rows="3" placeholder="Join the discussion" aria-label="Comment" class="input join-input" />
            <div class="join-row"><label class="join-consent"><input v-model="consent" type="checkbox">Publish this comment and its qualifying credential and endorsement evidence to peers.</label><button type="submit" class="ard-btn ard-btn-sm" :disabled="!comment.trim() || !consent">Comment</button></div>
          </form>
          <p v-else-if="!post.deleted" class="gated">{{ access.governed_fields.includes(post.subject_field_id) ? 'To post or comment here, earn an Apply-level or higher credential accepted by this topic’s policy. Self-issued credentials alone do not qualify. You can still read and vote.' : 'This topic has no pinned qualification policy on this network yet. Reading and voting are available; posting and commenting are closed.' }}</p>
          <AppReplicaDiscussionsComment v-for="item in comments" :key="item.id" :item="item" :items="rows" :actor="access.actor_did" :eligible="eligible" :depth="1" :sort="commentSort" @act="onAct" />
          <p v-if="!comments.length" class="no-comments">No comments yet. Start the conversation.</p>
        </section>
      </article>
      <p v-else class="not-found">This thread has not arrived on this device yet. Return to the feed and refresh after connecting to peers.</p>
    </div>

    <!-- Create a post -->
    <div v-else class="new-page">
      <a href="#discussions" class="new-back" @click.prevent="go('discussions')">← All discussions</a>
      <h1 class="h1">Create a post</h1>
      <label class="new-topic">Topic<select v-model="newField" class="ard-select new-select"><option v-for="f in postable" :key="f.id" :value="f.id">{{ f.icon_emoji }} {{ f.name }}</option></select></label>
      <AppReplicaDiscussionsComposer submit-label="Publish post" @submit="publish" @cancel="go('discussions')" />
    </div>
  </div>
</template>

<style scoped>
/* The app's route content padding (AppLayout: px-4 pt-6 pb-8 sm:px-6 lg:px-8). */
.ar-disc { padding: 1.5rem 1rem 2rem; line-height: 1.6; color: var(--app-foreground); font-family: var(--font-app); }
@container ar (min-width: 640px) { .ar-disc { padding-inline: 1.5rem; } }
@container ar (min-width: 1024px) { .ar-disc { padding-inline: 2rem; } }

/* Shared primitives for this screen and its children: the app's .btn, .input and select. */
.ar-disc :deep(.ard-btn) { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.625rem 1.25rem; border: 0; border-radius: var(--radius); background: var(--app-primary); color: var(--app-primary-foreground); font: inherit; font-size: 0.875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; transition: background-color 120ms, box-shadow 120ms, transform 120ms; }
.ar-disc :deep(.ard-btn:hover:not(:disabled)) { background: var(--app-primary-hover); box-shadow: 0 4px 14px color-mix(in srgb, var(--app-primary) 25%, transparent); }
.ar-disc :deep(.ard-btn:active:not(:disabled)) { transform: translateY(1px) scale(0.98); }
.ar-disc :deep(.ard-btn:disabled) { opacity: 0.5; cursor: not-allowed; }
.ar-disc :deep(.ard-btn-sm) { padding: 0.375rem 0.875rem; font-size: 0.8125rem; }
.ar-disc :deep(.ard-btn-ghost) { background: transparent; color: var(--app-foreground); }
.ar-disc :deep(.ard-btn-ghost:hover:not(:disabled)) { background: var(--app-muted); box-shadow: none; }
.ar-disc :deep(.input) { width: 100%; padding: 0.625rem 0.875rem; font: inherit; font-size: 1rem; line-height: 1.5; background: var(--app-background); border: 1px solid var(--app-input); border-radius: var(--radius); color: var(--app-foreground); transition: border-color 120ms, box-shadow 120ms; }
.ar-disc :deep(.input::placeholder) { color: var(--app-muted-foreground); }
.ar-disc :deep(.input:focus) { border-color: var(--app-primary); box-shadow: 0 0 0 2px var(--app-background), 0 0 0 4px var(--app-ring); outline: none; }
.ar-disc :deep(textarea.input) { resize: vertical; }
.ar-disc :deep(input[type="checkbox"]) { accent-color: var(--app-primary); }
.ard-select { appearance: none; background: var(--app-background) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%236b7280' stroke-width='1.8'%3E%3Cpath d='m5 7.5 5 5 5-5'/%3E%3C/svg%3E") no-repeat right 0.75rem center / 1rem; border: 1px solid var(--app-input); border-radius: var(--radius-lg); padding: 0.5rem 2.5rem 0.5rem 0.75rem; font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); cursor: pointer; }
.ard-select option { background: var(--app-card); color: var(--app-foreground); }

.h1 { font-size: 1.25rem; line-height: 1.75rem; font-weight: 700; letter-spacing: -0.015em; }

/* Feed */
/* Left-aligned rather than centered (the app's mx-auto), so every screen's
   content starts the same distance from the sidebar. */
.feed { max-width: 64rem; }
.feed-head { margin-bottom: 1.25rem; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
.intro { display: none; margin-top: 0.25rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.filters { margin-bottom: 1.25rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.topic { min-width: 0; flex: 1 1 0%; }
.sort { width: 6rem; }
.refresh svg { width: 1rem; height: 1rem; }
.refresh span { display: none; }
@container ar (min-width: 640px) {
  .intro { display: block; }
  .topic { flex: none; }
  .sort { width: auto; }
  .refresh { margin-inline-start: auto; }
  .refresh span { display: inline; }
}
.gate { margin-bottom: 1.25rem; border-radius: var(--radius-lg); background: color-mix(in srgb, var(--app-muted) 40%, transparent); padding: 0.75rem 1rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.gate summary { cursor: pointer; font-weight: 500; color: var(--app-foreground); }
.gate p { margin-top: 0.5rem; line-height: 1.625; }
.list { overflow: clip; border-radius: var(--radius-xl); background: var(--app-card); box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
.card { padding: 1.25rem 1rem; transition: background-color 120ms; }
.card + .card { border-top: 1px solid color-mix(in srgb, var(--app-border) 60%, transparent); }
.card:hover { background: color-mix(in srgb, var(--app-muted) 20%, transparent); }
@container ar (min-width: 640px) { .card { padding-inline: 1.25rem; } }
.card-meta { margin-bottom: 0.75rem; }
.card-link { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; color: inherit; text-decoration: none; }
.card-text { min-width: 0; }
.card-title { letter-spacing: -0.015em; overflow-wrap: break-word; font-size: 1rem; line-height: 1.375; font-weight: 600; }
.card-body { margin-top: 0.5rem; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: clip; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.card-url { margin-top: 0.25rem; overflow: clip; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; line-height: 1rem; color: var(--app-primary); }
.card-bar { margin-top: 0.75rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.card-comments { font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: var(--app-muted-foreground); text-decoration: none; }
.qualified { margin-inline-start: auto; font-size: 11px; color: var(--app-muted-foreground); }
.empty { padding-block: 1.25rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.legacy { margin-bottom: 0.5rem; border-radius: var(--radius-xl); background: var(--app-card); padding: 1rem; box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
.legacy-link { display: flex; align-items: center; gap: 1rem; color: inherit; text-decoration: none; }
.legacy-topic, .legacy-note { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.legacy-note { margin-top: 0.25rem; }
/* An h2 with only font-semibold: the app's base heading size (1.125rem, 1.25rem from 640px). */
.legacy-title { font-size: 1.125rem; line-height: 1.3; font-weight: 600; letter-spacing: -0.015em; }
@container ar (min-width: 640px) { .legacy-title { font-size: 1.25rem; } }

/* Post */
.post-page { max-width: 56rem; }
.back { margin-bottom: 1.25rem; display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); text-decoration: none; transition: color 120ms; }
.back:hover { color: var(--app-foreground); }
.post { overflow: clip; border-radius: var(--radius-xl); background: var(--app-card); box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
.post-main, .thread { padding: 1.25rem; }
@container ar (min-width: 640px) { .post-main, .thread { padding: 1.75rem; } }
.post-title { margin-top: 1rem; letter-spacing: -0.015em; overflow-wrap: break-word; font-size: 1.25rem; line-height: 1.375; font-weight: 700; }
@container ar (min-width: 640px) { .post-title { font-size: 1.5rem; } }
.post-edit { margin-top: 1.5rem; }
.post-body { margin-block: 1.25rem; white-space: pre-wrap; overflow-wrap: break-word; font-size: 0.875rem; line-height: 1.75rem; color: color-mix(in srgb, var(--app-foreground) 90%, transparent); }
.post-url { margin-bottom: 1.25rem; display: block; word-break: break-all; border-radius: var(--radius-lg); background: color-mix(in srgb, var(--app-muted) 40%, transparent); padding: 0.75rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-primary); text-decoration: none; }
.post-url:hover { text-decoration: underline; }
.post-video { margin-block: 1.25rem; overflow: clip; border-radius: var(--radius-lg); }
.post-bar { margin-top: 1.25rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.25rem; }
.post-count { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.end { margin-inline-start: auto; }
.post-proof { margin-top: 1.25rem; border-top: 1px solid color-mix(in srgb, var(--app-border) 50%, transparent); padding-top: 0.75rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.post-proof summary { cursor: pointer; }
.proof-body { margin-top: 0.5rem; line-height: 1.625; }
.proof-id { margin-top: 0.25rem; word-break: break-all; font-family: var(--font-app-mono); }
.thread { border-top: 1px solid color-mix(in srgb, var(--app-border) 60%, transparent); }
.thread-head { margin-bottom: 1.25rem; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; }
.thread-title { letter-spacing: -0.015em; font-size: 0.875rem; line-height: 1.25rem; font-weight: 600; }
.thread-title span { margin-inline-start: 0.25rem; font-weight: 400; color: var(--app-muted-foreground); }
.thread-sort { font-size: 0.75rem; line-height: 1rem; }
.join { margin-bottom: 1.5rem; }
.join-input { display: inline-block; vertical-align: baseline; }
.join-row { margin-top: 0.75rem; display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 0.75rem; }
.join-consent { display: flex; max-width: 32rem; align-items: flex-start; gap: 0.5rem; font-size: 0.75rem; line-height: 1.625; color: var(--app-muted-foreground); }
.join-consent input { margin: 0.125rem 0 0; flex-shrink: 0; }
.gated { margin-bottom: 1.25rem; border-radius: var(--radius-lg); background: color-mix(in srgb, var(--app-muted) 40%, transparent); padding: 0.625rem 0.75rem; font-size: 0.75rem; line-height: 1.625; color: var(--app-muted-foreground); }
.no-comments { padding-block: 1.5rem; text-align: center; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.not-found { font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }

/* Create a post */
.new-page { max-width: 48rem; }
.new-page > * + * { margin-top: 1.5rem; }
.new-back { display: inline-block; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); text-decoration: none; }
.new-page > .h1 { margin-top: 0; }
.new-topic { display: block; font-size: 0.875rem; line-height: 1.25rem; }
.new-select { margin-top: 0.5rem; display: block; width: 100%; border: 0; border-radius: var(--radius-xl); background-color: var(--app-card); padding: 0.75rem 2.5rem 0.75rem 0.75rem; box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }
</style>
