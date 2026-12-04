insert into public.training_modules(id,thai_name,english_name) values
('analytical','โยนิโสมนสิการ','Analytical Wisdom'),
('causal','อิทัปปัจจยตา','Causal Wisdom'),
('learning','วุฒิธรรม 4','Learning Wisdom'),
('practical','สัปปุริสธรรม 7','Practical Wisdom'),
('mastery','อิทธิบาท 4','Mastery Wisdom') on conflict(id) do nothing;
insert into public.wisdom_principles(id,title,pali_name,thai_name,original_meaning,worldly_application,source,source_reference) values
('analytical','Analytical Wisdom','Yonisomanasikāra','โยนิโสมนสิการ','การพิจารณาโดยแยบคาย','ตรวจสอบสมมติฐานและหลักฐาน',null,null),
('causal','Causal Wisdom','Idappaccayatā','อิทัปปัจจยตา','ความเป็นไปตามเหตุปัจจัย','แยกความสัมพันธ์ร่วมออกจากเหตุและผล',null,null),
('learning','Learning Wisdom',null,'วุฒิธรรม 4','คบสัตบุรุษ ฟังสัทธรรม พิจารณาโดยแยบคาย ปฏิบัติธรรมสมควรแก่ธรรม','เลือกแหล่งเรียนรู้ พิจารณาและประยุกต์',null,null),
('practical','Practical Wisdom','Sappurisa-dhamma','สัปปุริสธรรม 7','รู้เหตุ รู้ผล รู้ตน รู้ประมาณ รู้กาล รู้ชุมชน รู้บุคคล','พิจารณาเป้าหมายและบริบทในการตัดสินใจ',null,null),
('mastery','Mastery Wisdom','Iddhipāda','อิทธิบาท 4','ฉันทะ วิริยะ จิตตะ วิมังสา','ฝึกอย่างมีเป้าหมายและตรวจสอบเพื่อปรับปรุง',null,null)
on conflict(id) do nothing;
