// Common first names categorized by typical gender association
// This is a simplified heuristic - covers most common Western names

const MALE_NAMES = new Set([
  // Common male names
  'james', 'john', 'robert', 'michael', 'william', 'david', 'richard', 'joseph',
  'thomas', 'charles', 'christopher', 'daniel', 'matthew', 'anthony', 'mark',
  'donald', 'steven', 'paul', 'andrew', 'joshua', 'kenneth', 'kevin', 'brian',
  'george', 'timothy', 'ronald', 'edward', 'jason', 'jeffrey', 'ryan', 'jacob',
  'gary', 'nicholas', 'eric', 'jonathan', 'stephen', 'larry', 'justin', 'scott',
  'brandon', 'benjamin', 'samuel', 'raymond', 'gregory', 'frank', 'alexander',
  'patrick', 'jack', 'dennis', 'jerry', 'tyler', 'aaron', 'jose', 'adam',
  'nathan', 'henry', 'douglas', 'zachary', 'peter', 'kyle', 'noah', 'ethan',
  'jeremy', 'walter', 'christian', 'keith', 'roger', 'terry', 'austin', 'sean',
  'gerald', 'carl', 'harold', 'dylan', 'arthur', 'lawrence', 'jordan', 'jesse',
  'bryan', 'billy', 'bruce', 'gabriel', 'joe', 'logan', 'albert', 'willie',
  'alan', 'eugene', 'russell', 'vincent', 'philip', 'bobby', 'johnny', 'bradley',
  'roy', 'ralph', 'eugene', 'randy', 'wayne', 'elijah', 'victor', 'martin',
  'marcus', 'theodore', 'alex', 'max', 'luke', 'leo', 'ian', 'oscar', 'caleb',
  'miles', 'eli', 'adrian', 'mike', 'bob', 'bill', 'tom', 'jim', 'dan', 'matt',
  'chris', 'steve', 'dave', 'ben', 'sam', 'nick', 'tony', 'jake', 'cole', 'seth',
  'warren', 'carl', 'marcus', 'philip', 'raj', 'vikram', 'chen', 'wei', 'hiroshi',
]);

const FEMALE_NAMES = new Set([
  // Common female names
  'mary', 'patricia', 'jennifer', 'linda', 'elizabeth', 'barbara', 'susan',
  'jessica', 'sarah', 'karen', 'lisa', 'nancy', 'betty', 'margaret', 'sandra',
  'ashley', 'kimberly', 'emily', 'donna', 'michelle', 'dorothy', 'carol',
  'amanda', 'melissa', 'deborah', 'stephanie', 'rebecca', 'sharon', 'laura',
  'cynthia', 'kathleen', 'amy', 'angela', 'shirley', 'anna', 'brenda', 'pamela',
  'emma', 'nicole', 'helen', 'samantha', 'katherine', 'christine', 'debra',
  'rachel', 'carolyn', 'janet', 'catherine', 'maria', 'heather', 'diane',
  'ruth', 'julie', 'olivia', 'joyce', 'virginia', 'victoria', 'kelly', 'lauren',
  'christina', 'joan', 'evelyn', 'judith', 'megan', 'andrea', 'cheryl', 'hannah',
  'jacqueline', 'martha', 'gloria', 'teresa', 'ann', 'sara', 'madison', 'frances',
  'kathryn', 'janice', 'jean', 'abigail', 'alice', 'judy', 'sophia', 'grace',
  'denise', 'amber', 'doris', 'marilyn', 'danielle', 'beverly', 'isabella',
  'theresa', 'diana', 'natalie', 'brittany', 'charlotte', 'marie', 'kayla',
  'alexis', 'lori', 'lucy', 'claire', 'sophie', 'julia', 'ella', 'chloe',
  'mia', 'ava', 'lily', 'zoe', 'maya', 'kate', 'natasha', 'elena', 'nina',
  'eva', 'rosa', 'jasmine', 'ivy', 'ruby', 'stella', 'aurora', 'bella', 'violet',
  'priya', 'aisha', 'mei', 'yuki', 'sakura', 'kim', 'jane', 'jill', 'sue', 'ann',
]);

/**
 * Infers gender from a person's first name
 * Returns "female" as default if name is not recognized
 */
export function inferGenderFromName(fullName: string): "male" | "female" {
  if (!fullName) return "female";
  
  // Extract first name (first word before space)
  const firstName = fullName.trim().split(/\s+/)[0].toLowerCase();
  
  if (MALE_NAMES.has(firstName)) {
    return "male";
  }
  
  if (FEMALE_NAMES.has(firstName)) {
    return "female";
  }
  
  // Default to female for unrecognized names
  return "female";
}
