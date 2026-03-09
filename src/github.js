const { Octokit } = require('@octokit/rest');
const { config } = require('./config');

const octokit = new Octokit({ auth: config.github.token });

/**
 * 특정 레포의 오픈 PR 목록 조회 (리뷰 정보 포함)
 * @param {string} owner
 * @param {string} repo
 * @returns {Promise<Array>} PR 상세 정보 배열
 */
async function getOpenPRsWithReviews(owner, repo) {
  const prs = [];

  // 페이지네이션으로 모든 오픈 PR 가져오기
  const iterator = octokit.paginate.iterator(octokit.rest.pulls.list, {
    owner,
    repo,
    state: 'open',
    per_page: 50,
  });

  for await (const { data } of iterator) {
    for (const pr of data) {
      // draft PR은 리뷰 대상에서 제외
      if (pr.draft) continue;

      const [detail, reviews, requestedReviewers] = await Promise.all([
        octokit.rest.pulls.get({ owner, repo, pull_number: pr.number }),
        getLatestReviews(owner, repo, pr.number),
        getRequestedReviewers(owner, repo, pr.number),
      ]);

      const prDetail = detail.data;

      prs.push({
        number: pr.number,
        title: pr.title,
        url: pr.html_url,
        author: pr.user.login,
        createdAt: pr.created_at,
        updatedAt: pr.updated_at,
        labels: pr.labels.map((l) => l.name),
        additions: prDetail.additions,
        deletions: prDetail.deletions,
        changedFiles: prDetail.changed_files,
        reviews,
        requestedReviewers,
        repo,
        owner,
      });
    }
  }

  return prs;
}

/**
 * PR의 최신 리뷰 목록 조회 (리뷰어별 가장 최근 상태만)
 * @param {string} owner
 * @param {string} repo
 * @param {number} prNumber
 * @returns {Promise<Array>}
 */
async function getLatestReviews(owner, repo, prNumber) {
  try {
    const { data: reviews } = await octokit.rest.pulls.listReviews({
      owner,
      repo,
      pull_number: prNumber,
    });

    // 리뷰어별로 가장 최신 리뷰만 남기기
    const latestByReviewer = new Map();
    for (const review of reviews) {
      const reviewer = review.user.login;
      const existing = latestByReviewer.get(reviewer);
      if (
        !existing ||
        new Date(review.submitted_at) > new Date(existing.submitted_at)
      ) {
        latestByReviewer.set(reviewer, {
          reviewer,
          state: review.state, // APPROVED, CHANGES_REQUESTED, COMMENTED, DISMISSED
          submittedAt: review.submitted_at,
        });
      }
    }

    return Array.from(latestByReviewer.values());
  } catch (err) {
    console.error(
      `[GitHub] 리뷰 조회 실패 (${owner}/${repo}#${prNumber}):`,
      err.message,
    );
    return [];
  }
}

/**
 * PR의 리뷰 요청된 리뷰어 목록 조회
 * @param {string} owner
 * @param {string} repo
 * @param {number} prNumber
 * @returns {Promise<string[]>}
 */
async function getRequestedReviewers(owner, repo, prNumber) {
  try {
    const { data } = await octokit.rest.pulls.listRequestedReviewers({
      owner,
      repo,
      pull_number: prNumber,
    });
    return data.users.map((u) => u.login);
  } catch (err) {
    console.error(
      `[GitHub] 리뷰 요청 조회 실패 (${owner}/${repo}#${prNumber}):`,
      err.message,
    );
    return [];
  }
}

/**
 * 지정한 레포 목록의 오픈 PR 전체 조회
 * @param {{ owner: string, name: string }[]} repos
 * @returns {Promise<Array>}
 */
async function getOpenPRsForRepos(repos) {
  const results = [];
  for (const repo of repos) {
    try {
      console.log(`[GitHub] ${repo.owner}/${repo.name} PR 조회 중...`);
      const prs = await getOpenPRsWithReviews(repo.owner, repo.name);
      results.push(...prs);
      console.log(
        `[GitHub] ${repo.owner}/${repo.name}: 오픈 PR ${prs.length}개`,
      );
    } catch (err) {
      console.error(
        `[GitHub] ${repo.owner}/${repo.name} 조회 실패:`,
        err.message,
      );
    }
  }
  return results;
}

/**
 * PR이 stale 상태인지 확인
 * - 리뷰가 전혀 없거나
 * - 마지막 실질적 리뷰(APPROVED / CHANGES_REQUESTED) 이후 X시간 이상 경과
 * @param {object} pr
 * @param {number} staleHours
 * @returns {{ isStale: boolean, staleSince: Date, reason: string }}
 */
function checkIfStale(pr, staleHours) {
  const now = new Date();
  const staleThresholdMs = staleHours * 60 * 60 * 1000;

  const substantiveReviews = pr.reviews.filter(
    (r) => r.state === 'APPROVED' || r.state === 'CHANGES_REQUESTED',
  );

  // 실질적 리뷰가 없으면 PR 생성 시간 기준
  if (substantiveReviews.length === 0) {
    const prCreatedAt = new Date(pr.createdAt);
    const elapsed = now - prCreatedAt;
    if (elapsed >= staleThresholdMs) {
      return {
        isStale: true,
        staleSince: prCreatedAt,
        reason: '리뷰가 없음',
      };
    }
    return { isStale: false };
  }

  // 가장 최근 실질적 리뷰 이후 시간 확인
  const lastReview = substantiveReviews.sort(
    (a, b) => new Date(b.submittedAt) - new Date(a.submittedAt),
  )[0];

  // CHANGES_REQUESTED 이후 PR 작성자가 수정했지만 다시 리뷰가 없는 경우
  if (lastReview.state === 'CHANGES_REQUESTED') {
    const lastReviewAt = new Date(lastReview.submittedAt);
    const prUpdatedAt = new Date(pr.updatedAt);
    // PR이 리뷰 이후 업데이트됐으면 수정 완료 → 재리뷰 대기
    if (prUpdatedAt > lastReviewAt) {
      const elapsed = now - prUpdatedAt;
      if (elapsed >= staleThresholdMs) {
        return {
          isStale: true,
          staleSince: prUpdatedAt,
          reason: '수정 후 재리뷰 대기 중',
        };
      }
    }
  }

  return { isStale: false };
}

module.exports = {
  getOpenPRsForRepos,
  getOpenPRsWithReviews,
  checkIfStale,
};
