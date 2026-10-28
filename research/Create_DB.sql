-- CREATE TABLES

-- Users & User Info
CREATE TABLE `user` (
  `user_id` integer PRIMARY KEY AUTO_INCREMENT,
  `username` varchar(20) NOT NULL UNIQUE,
  `password` char(60) NOT NULL,
  `email` varchar(254) NOT NULL UNIQUE,
  `auth_token` char(64),
  `role` enum('Admin','Student','Professor') NOT NULL
);

CREATE TABLE `user_info` (
  `user_id` integer PRIMARY KEY,
  `first_name` varchar(50) NOT NULL,
  `last_name` varchar(50),
  `pronouns` varchar(20),
  `university` varchar(50),
  CONSTRAINT user_details FOREIGN KEY (user_id) REFERENCES `user` (user_id)
);

CREATE TABLE `student` (
  `user_id` integer PRIMARY KEY,
  `graduation_year` integer,
  `major` varchar(50),
  CONSTRAINT student_is_user FOREIGN KEY (user_id) REFERENCES `user` (user_id)
);

CREATE TABLE `professor` (
  `user_id` integer PRIMARY KEY,
  `department` varchar(50),
  CONSTRAINT professor_is_user FOREIGN KEY (user_id) REFERENCES `user` (user_id)
);

-- Courses & Course Info
CREATE TABLE course (
  course_id integer PRIMARY KEY AUTO_INCREMENT,
  `name` varchar(45) NOT NULL,
  code varchar(10) NOT NULL, -- E.g. MTH 101
  professor_id integer NOT NULL,
  CONSTRAINT course_has_professor FOREIGN KEY (professor_id) REFERENCES professor (user_id)
);

CREATE TABLE course_enrollment (
  course_id integer,
  user_id integer,
  is_enrolled boolean not null, -- Has the user accepted their invite?
  invite_code integer not null, -- Invite codes are numeric and should be randomly generated, 0000000000 - 2147483647
  PRIMARY KEY (course_id, user_id),
  constraint user_in_course foreign key (user_id) references `user` (user_id),
  constraint course_enrollment_associated_with_course foreign key (course_id) references course (course_id)
);

-- Discussion Board
CREATE TABLE discussion_board (
  course_id integer primary key,
  `description` varchar(100),
  constraint discussion_board_associated_with_course foreign key (course_id) references course (course_id)
);

CREATE TABLE discussion_post (
  post_id integer primary key auto_increment,
  course_id integer,
  user_id integer,
  created_at datetime not null,
  title varchar(100) not null,
  body varchar(3000),
  constraint discussion_post_on_board foreign key (course_id) references discussion_board (course_id),
  constraint user_creates_discussion_post foreign key (user_id) references `user` (user_id)
);

CREATE TABLE discussion_replies (
  reply_id integer primary key auto_increment,
  post_id integer,
  user_id integer,
  created_at datetime not null,
  body varchar(3000),
  constraint user_replies_to_discussion foreign key (user_id) references `user` (user_id),
  constraint reply_to_discussion_post foreign key (post_id) references discussion_post (post_id)
);

-- Quizzes
CREATE TABLE quiz (
  quiz_id integer AUTO_INCREMENT primary key,
  author_id integer,
  created_at datetime not null,
  title varchar(100) not null,
  course varchar(45) not null,
  no_questions integer not null,
  `description` varchar(150),
  is_draft boolean not null,
  attempt_score float(5,2),
  constraint user_creates_quiz foreign key (author_id) references `user` (user_id)
);

CREATE TABLE quiz_question (
  question_id integer auto_increment primary key,
  quiz_id integer,
  question_order integer,
  body varchar(150) not null,
  constraint question_part_of_quiz foreign key (quiz_id) references quiz (quiz_id)
);

CREATE TABLE quiz_answer (
  answer_id integer auto_increment primary key,
  question_id integer,
  answer_order integer,
  body varchar(50) not null,
  is_correct boolean not null,
  constraint quiz_answer_part_of_quiz_question foreign key (question_id) references quiz_question (question_id)
);

-- Flashcards
CREATE TABLE flash_card (
  card_id integer primary key auto_increment,
  author_id integer,
  created_at datetime not null,
  question varchar(150) not null,
  answer varchar(150) not null,
  constraint user_creates_flash_card foreign key (author_id) references `user` (user_id)
);

-- Notes
CREATE TABLE note (
  note_id integer primary key auto_increment,
  author_id integer,
  title varchar(100) not null,
  class_name varchar(45),
  body varchar(4000),
  in_trash boolean not null, -- Card #20, for soft-removing posts
  constraint user_creates_note foreign key (author_id) references `user` (user_id)
);

-- Study groups
CREATE TABLE study_group (
  group_id integer auto_increment primary key,
  `name` varchar(100) not null,
  `description` varchar(150),
  max_members integer
);

CREATE TABLE study_group_post (
  post_id integer primary key auto_increment,
  group_id integer,
  user_id integer,
  created_at datetime not null, -- Order by time posted
  title varchar(100) not null,
  body varchar(3000),
  is_edited boolean default(0),
  constraint user_creates_post foreign key (user_id) references `user` (user_id),
  constraint post_in_study_group foreign key (group_id) references study_group (group_id)
);

CREATE TABLE study_group_reply (
  reply_id integer primary key auto_increment,
  post_id integer,
  user_id integer,
  created_at datetime not null, -- Order by time replied
  body varchar(3000),
  constraint user_creates_reply foreign key (user_id) references `user` (user_id),
  constraint reply_to_study_group_post foreign key (post_id) references study_group_post (post_id)
);

CREATE TABLE study_group_membership (
  group_id integer,
  user_id integer,
  is_member boolean not null, -- Has the user accepted their invite?
  invite_code integer not null, -- Invite codes are numeric and should be randomly generated, 0000000000 - 2147483647
  primary key (group_id, user_id),
  constraint user_in_study_group foreign key (user_id) references `user` (user_id)
);

-- Calendars
CREATE TABLE calendar (
  user_id integer primary key,
  `date_format` enum("MM/DD/YYYY", "DD/MM/YYYY", "YYYY/MM/DD") not null,
  constraint user_has_calendar foreign key (user_id) references `user` (user_id)
);

CREATE TABLE `event` (
  event_id integer primary key auto_increment,
  user_id integer,
  title varchar(100) not null,
  `description` varchar(150),
  start_at datetime not null,
  end_at datetime not null,
  repeat_days varchar(7), -- String with one letter for each day of the week -- S, M, T, W, R, F, A
  color char(6) not null, -- Hex code not including #,
  constraint user_has_event foreign key (user_id) references `user` (user_id)
);

CREATE TABLE event_tags (
  tag_id integer primary key auto_increment,
  event_id integer not null,
  `description` varchar(150) not null,
  is_deadline boolean not null,
  constraint tag_part_of_event foreign key (event_id) references event (event_id)
);

CREATE TABLE task (
  task_id integer primary key auto_increment,
  user_id integer,
  title varchar(100) not null,
  `description` varchar(150),
  deadline datetime,
  color char(6) not null,
  constraint user_has_task foreign key (user_id) references `user` (user_id)
);

CREATE TABLE password_resets (
  `email` varchar(254) PRIMARY KEY,
  reset_token char(64),
  constraint reset_associated_with_email foreign key (email) references `user` (email)
);


-- ADD CONSTRAINTS TO TABLES
ALTER TABLE `user` AUTO_INCREMENT = 100;
ALTER TABLE course AUTO_INCREMENT = 100;
ALTER TABLE discussion_post AUTO_INCREMENT = 100;
ALTER TABLE discussion_replies AUTO_INCREMENT = 100;
ALTER TABLE quiz AUTO_INCREMENT = 100;
ALTER TABLE quiz_question AUTO_INCREMENT = 100;
ALTER TABLE quiz_answer AUTO_INCREMENT = 100;
ALTER TABLE flash_card AUTO_INCREMENT = 100;
ALTER TABLE note AUTO_INCREMENT = 100;
ALTER TABLE study_group AUTO_INCREMENT = 100;
ALTER TABLE study_group_post AUTO_INCREMENT = 100;
ALTER TABLE `event` AUTO_INCREMENT = 100;
ALTER TABLE event_tags AUTO_INCREMENT = 100;
ALTER TABLE task AUTO_INCREMENT = 100;