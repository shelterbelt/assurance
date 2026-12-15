/*
 * Assurance
 * 
 * Created by Mark Johnson
 * 
 * Copyright (c) 2015 - 2023 Mark Johnson
 * 
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *    http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 * 
 */

package com.markallenjohnson.assurance.model.compare.file;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

import org.apache.logging.log4j.Logger;
import org.apache.logging.log4j.LogManager;

public abstract class HashFileCompareValidator extends FileCompareValidator
{
	private static final String HASH_ALGORITHM = "SHA-384";
	private static final int BUFFER_SIZE = 8192;

	private Logger logger = LogManager.getLogger(HashFileCompareValidator.class);

	protected boolean performHashCompare(File file1, File file2) throws NoSuchAlgorithmException, IOException
	{
		byte[] file1Hash = this.calculateHashForFile(file1);
		byte[] file2Hash = this.calculateHashForFile(file2);

		boolean result = MessageDigest.isEqual(file1Hash, file2Hash);
		StringBuilder message = new StringBuilder(512);
		logger.info(message.append("Comparison for ").append(file1).append(" and ").append(file2).append(" is: ").append(result));
		message.setLength(0);
		return result;
	}

	public byte[] calculateHashForFile(File file) throws NoSuchAlgorithmException, IOException
	{
		MessageDigest hashGenerator = MessageDigest.getInstance(HASH_ALGORITHM);

		try (InputStream is = new FileInputStream(file))
		{
			byte[] buffer = new byte[BUFFER_SIZE];
			int len;
			while ((len = is.read(buffer)) != -1)
			{
				// hash only the bytes this read returned
				hashGenerator.update(buffer, 0, len);
			}
		}

		return hashGenerator.digest();
	}
}
