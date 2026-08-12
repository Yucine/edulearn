import { TESTS_BY_SUBJECT } from '../data/tests'

// Достижение за 100% в каждом пробном тесте — по одному на тест, а не одно общее
export function getTestAchievements() {
  const list = []
  for (const subjectData of Object.values(TESTS_BY_SUBJECT)) {
    for (const test of subjectData.tests) {
      list.push({
        id: `ach-test-${test.id}`,
        name: `${test.title}: без ошибок`,
        description: `Набери 100% в тесте «${test.title}»`,
        icon: 'Award',
        testId: test.id,
      })
    }
  }
  return list
}
