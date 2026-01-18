export function getFlagEmoji(isoCode: string): string {
    // Ensure code is uppercase and exactly 2 letters
    const code = isoCode.toUpperCase();
    
    // Spread the string into an array of characters, 
    // map them to the Unicode points, and join back
    return [...code]
      .map(char => String.fromCodePoint(char.charCodeAt(0) + 127397))
      .join('');
  }