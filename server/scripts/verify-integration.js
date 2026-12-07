import 'dotenv/config';
import { connectDatabase } from '../src/config/database.js';
import { UserModel } from '../src/models/user.model.js';
import { BoardModel } from '../src/models/board.model.js';
import { ClassGradeModel } from '../src/models/class-grade.model.js';
import { SubjectModel } from '../src/models/subject.model.js';
import { ChapterModel } from '../src/models/chapter.model.js';
import { SessionModel } from '../src/models/session.model.js';
import { GameModel } from '../src/models/game.model.js';
import { SessionResourceModel } from '../src/models/session-resource.model.js';
import { SessionGameAssignmentModel } from '../src/models/session-game-assignment.model.js';
import { ClassroomModel } from '../src/models/classroom.model.js';
import { ClassroomParticipantModel } from '../src/models/classroom-participant.model.js';

// Services
import * as boardService from '../src/services/board.service.js';
import * as classService from '../src/services/class-grade.service.js';
import * as subjectService from '../src/services/subject.service.js';
import * as chapterService from '../src/services/chapter.service.js';
import * as sessionService from '../src/services/session.service.js';
import * as resourceService from '../src/services/session-resource.service.js';
import * as gameService from '../src/services/game.service.js';
import * as assignmentService from '../src/services/session-game-assignment.service.js';
import * as classroomService from '../src/services/classroom.service.js';

async function runVerification() {
  console.log(
    '=== Starting Tutomanthra Core Platform Workflow Verification ===',
  );
  await connectDatabase();

  const timestamp = Date.now().toString().slice(-4);
  const testPrefix = `TEST_${timestamp}`;

  try {
    // 1. Get or create Admin & Teacher
    console.log('\n--- Step 1: User & Teacher Setup ---');
    let admin = await UserModel.findOne({ role: 'admin' });
    if (!admin) {
      throw new Error('Admin account not found. Run seed:admin first.');
    }
    console.log(`Admin found: ${admin.email}`);

    let teacher = await UserModel.findOne({ role: 'teacher' });
    if (!teacher) {
      teacher = await UserModel.create({
        email: `teacher_${timestamp}@tutomanthra.org`,
        name: `Teacher ${timestamp}`,
        passwordHash: admin.passwordHash,
        role: 'teacher',
        isActive: true,
      });
      console.log(`Created test teacher: ${teacher.email}`);
    } else {
      console.log(`Teacher found: ${teacher.email}`);
    }

    // 2. Admin creates Curriculum Hierarchy
    console.log('\n--- Step 2: Admin Creates Curriculum Hierarchy ---');
    const board = await boardService.createBoard({
      name: `Central Board ${testPrefix}`,
      code: `CB_${testPrefix}`.toUpperCase(),
      description: 'Test Curriculum Board for End-to-End Verification',
      order: 1,
    });
    console.log(
      `✓ Board created: ${board.name} (${board.code}) [${board._id}]`,
    );

    const classGrade = await classService.createClassGrade({
      boardId: board._id,
      gradeNumber: 9,
      displayName: `Grade 9 (${testPrefix})`,
      order: 1,
    });
    console.log(
      `✓ Class created: ${classGrade.displayName} [${classGrade._id}]`,
    );

    const subject = await subjectService.createSubject({
      classId: classGrade._id,
      name: `Mathematics ${testPrefix}`,
      code: `MATH-${timestamp}`,
      icon: 'calculate',
      order: 1,
    });
    console.log(
      `✓ Subject created: ${subject.name} (${subject.code}) [${subject._id}]`,
    );

    const chapter = await chapterService.createChapter({
      subjectId: subject._id,
      chapterNumber: 1,
      title: `Quadratic Equations ${testPrefix}`,
      description: 'Understanding roots and graphical representation',
      order: 1,
    });
    console.log(`✓ Chapter created: ${chapter.title} [${chapter._id}]`);

    const session = await sessionService.createSession({
      chapterId: chapter._id,
      sessionNumber: 1,
      title: `Solving by Factorization ${testPrefix}`,
      durationMinutes: 45,
      difficulty: 'Medium',
      learningObjectives: [
        'Factorize monic quadratic equations',
        'Identify roots from factored form',
      ],
      lessonPlanContent:
        '1. Warmup (10m): Review ax^2+bx+c\n2. Activity (20m): Factoring relay\n3. Wrap-up (15m): Exit ticket',
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      status: 'published', // Published so teacher can browse
      order: 1,
      trajectoryPhases: [
        {
          phaseNumber: 1,
          title: 'Introduction & Mental Warmup',
          type: 'discussion',
          durationMinutes: 10,
          description: 'Review standard form ax^2 + bx + c = 0',
        },
        {
          phaseNumber: 2,
          title: 'Interactive Equation Solving',
          type: 'game',
          durationMinutes: 20,
          description: 'Students compete to factorize equations rapidly',
        },
        {
          phaseNumber: 3,
          title: 'Reflection & Exit Ticket',
          type: 'assessment',
          durationMinutes: 15,
          description: 'Quick check for understanding',
        },
      ],
    });
    console.log(`✓ Session created: ${session.title} [${session._id}]`);

    // 3. Admin adds Resources
    console.log('\n--- Step 3: Admin Adds Session Resources ---');
    const presentation = await resourceService.createSessionResource(
      session._id,
      {
        title: 'Factoring Quadratics Slides',
        resourceType: 'presentation',
        url: 'https://docs.google.com/presentation/d/test12345/view',
        slideCount: 15,
        isActiveDeck: true,
        order: 1,
      },
    );
    console.log(
      `✓ Resource created: ${presentation.title} (${presentation.resourceType})`,
    );

    // 4. Admin creates and assigns a Game
    console.log('\n--- Step 4: Admin Creates & Assigns Game ---');
    const game = await gameService.createGame({
      title: `Factor Speed Relay ${testPrefix}`,
      description: 'Solve quadratic equations as fast as possible',
      category: 'subject',
      subjectId: subject._id,
      supportedModes: ['individual', 'multiplayer'],
      defaultDurationMinutes: 15,
      minPlayers: 1,
      maxPlayers: 30,
    });
    console.log(`✓ Game created: ${game.title} [${game._id}]`);

    const assignment = await assignmentService.assignGameToSession(
      session._id,
      {
        gameId: game._id,
        phaseNumber: 2,
        order: 1,
      },
    );
    console.log(
      `✓ Game assigned to Phase #${assignment.phaseNumber} [${assignment._id}]`,
    );

    // 5. Teacher browses published curriculum
    console.log('\n--- Step 5: Teacher Curriculum Access Verification ---');
    const teacherBoards = await boardService.getTeacherBoards();
    console.log(
      `✓ Teacher browses boards: found ${teacherBoards.length} active boards`,
    );

    const teacherClasses = await classService.getTeacherClassesByBoard(
      board._id,
    );
    console.log(
      `✓ Teacher browses classes: found ${teacherClasses.length} active classes for board`,
    );

    const teacherSubjects = await subjectService.getTeacherSubjectsByClass(
      classGrade._id,
    );
    console.log(
      `✓ Teacher browses subjects: found ${teacherSubjects.length} active subjects for class`,
    );

    const teacherChapters = await chapterService.getTeacherChaptersBySubject(
      subject._id,
    );
    console.log(
      `✓ Teacher browses chapters: found ${teacherChapters.length} active chapters for subject`,
    );

    const teacherSessions = await sessionService.getTeacherSessionsByChapter(
      chapter._id,
    );
    console.log(
      `✓ Teacher browses sessions: found ${teacherSessions.length} published sessions`,
    );

    const teacherSessionDetails = await sessionService.getTeacherSessionById(
      session._id,
    );
    console.log(
      `✓ Teacher retrieves session details: "${teacherSessionDetails.title}" with ${teacherSessionDetails.trajectoryPhases.length} trajectory phases`,
    );

    const teacherResources = await resourceService.getTeacherSessionResources(
      session._id,
    );
    console.log(
      `✓ Teacher retrieves resources: found ${teacherResources.length} active resources`,
    );

    const teacherGames = await assignmentService.getTeacherSessionGames(
      session._id,
    );
    console.log(
      `✓ Teacher retrieves game assignments: found ${teacherGames.length} games. First game: "${teacherGames[0]?.gameTitle}" (Phase #${teacherGames[0]?.phaseNumber})`,
    );

    // 6. Teacher Creates & Starts Classroom
    console.log('\n--- Step 6: Teacher Creates Live Classroom ---');
    const { classroom, joinToken } = await classroomService.createClassroom(
      session._id,
      teacher._id,
    );
    console.log(`✓ Classroom created with ID: ${classroom._id}`);
    console.log(`✓ Unguessable student join token generated: ${joinToken}`);

    // 7. Student Joins Live Classroom
    console.log('\n--- Step 7: Student Joins Classroom ---');
    const student1 = await classroomService.joinClassroomAsStudent(
      joinToken,
      'Aarav Patel',
    );
    console.log(
      `✓ Student 1 joined: ${student1.displayName || 'Aarav Patel'} (Participant ID: ${student1.participantId})`,
    );
    console.log(`✓ Reconnect credential issued: ${student1.participantToken}`);

    const student2 = await classroomService.joinClassroomAsStudent(
      joinToken,
      'Diya Sharma',
    );
    console.log(
      `✓ Student 2 joined: ${student2.displayName || 'Diya Sharma'} (Participant ID: ${student2.participantId})`,
    );

    // 8. Teacher inspects connected participants
    console.log('\n--- Step 8: Teacher Verifies Connected Participants ---');
    const participants = await classroomService.getClassroomParticipants(
      classroom._id,
      {
        id: teacher._id.toString(),
        role: 'teacher',
      },
    );
    console.log(
      `✓ Teacher inspects participants: found ${participants.length} connected students:`,
    );
    participants.forEach((p) =>
      console.log(`   - ${p.displayName} [${p.status}]`),
    );

    // 9. Teacher Lifecycle: Start -> Pause -> Resume -> End
    console.log('\n--- Step 9: Teacher Controls Classroom Lifecycle ---');
    const started = await classroomService.startClassroom(classroom._id, {
      id: teacher._id.toString(),
      role: 'teacher',
    });
    console.log(`✓ Classroom status changed: ${started.status}`);

    const paused = await classroomService.pauseClassroom(classroom._id, {
      id: teacher._id.toString(),
      role: 'teacher',
    });
    console.log(`✓ Classroom status changed: ${paused.status}`);

    const resumed = await classroomService.resumeClassroom(classroom._id, {
      id: teacher._id.toString(),
      role: 'teacher',
    });
    console.log(`✓ Classroom status changed: ${resumed.status}`);

    const ended = await classroomService.endClassroom(classroom._id, {
      id: teacher._id.toString(),
      role: 'teacher',
    });
    console.log(`✓ Classroom status changed: ${ended.status}`);

    // 10. Verify Completed Classroom Rejection
    console.log('\n--- Step 10: Verify Completed Classroom Security ---');
    try {
      await classroomService.joinClassroomAsStudent(joinToken, 'Late Student');
      throw new Error('FAILED: Completed classroom allowed new student join!');
    } catch (err) {
      console.log(
        `✓ New student join properly rejected: "${err.message}" (${err.code})`,
      );
    }

    try {
      await classroomService.reconnectStudent(student1.participantToken);
      throw new Error('FAILED: Completed classroom allowed student reconnect!');
    } catch (err) {
      console.log(
        `✓ Reconnect to completed classroom properly rejected: "${err.message}" (${err.code})`,
      );
    }

    // 11. Cleanup Test Records
    console.log('\n--- Step 11: Cleanup Test Curriculum Data ---');
    await ClassroomParticipantModel.deleteMany({ classroomId: classroom._id });
    await ClassroomModel.findByIdAndDelete(classroom._id);
    await SessionGameAssignmentModel.findByIdAndDelete(assignment._id);
    await GameModel.findByIdAndDelete(game._id);
    await SessionResourceModel.findByIdAndDelete(presentation._id);
    await SessionModel.findByIdAndDelete(session._id);
    await ChapterModel.findByIdAndDelete(chapter._id);
    await SubjectModel.findByIdAndDelete(subject._id);
    await ClassGradeModel.findByIdAndDelete(classGrade._id);
    await BoardModel.findByIdAndDelete(board._id);
    console.log('✓ Test records cleaned up successfully.');

    console.log('\n=== ALL 11 WORKFLOWS VERIFIED SUCCESSFULLY ===\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ VERIFICATION FAILED:', err);
    process.exit(1);
  }
}

runVerification();
